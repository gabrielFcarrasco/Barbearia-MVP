# --- Imports de Bibliotecas de Terceiros (Django, DRF, etc.) ---
from django.contrib.auth.models import User, Group
from django.db import IntegrityError
from django.utils import timezone
from dj_rest_auth.registration.serializers import RegisterSerializer
from rest_framework import serializers
from rest_framework.authtoken.models import Token
from rest_framework.authtoken.models import Token
from rest_framework.serializers import ValidationError


# --- Imports da Aplicação Local (nosso app 'agendamentos') ---
from .models import Agendamento, Cliente, Profissional, Servico, Promocao, HorarioFuncionamento, Bloqueio, ProgramaFidelidade, ProgressoFidelidadeCliente
import random

class ServicoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Servico
        # '__all__' é um atalho para dizer "inclua todos os campos do modelo"
        fields = '__all__'

class ProfissionalListSerializer(serializers.ModelSerializer):
    """Serializer para LISTAR os profissionais no dashboard do admin."""
    # Pegamos o email do User associado, se houver
    email = serializers.EmailField(source='usuario.email', read_only=True, default=None)

    class Meta:
        model = Profissional
        fields = ['id', 'nome_completo', 'telefone', 'email', 'status', 'token_convite']


class ProfissionalInviteSerializer(serializers.ModelSerializer):
    """Serializer para o admin CRIAR um novo convite de profissional."""
    class Meta:
        model = Profissional
        fields = ['nome_completo', 'telefone']

class ProfissionalFinalizeSerializer(serializers.Serializer):
    token_convite = serializers.UUIDField()
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    password2 = serializers.CharField(write_only=True) # Adicionando confirmação de senha

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("Este e-mail já está em uso.")
        return value

    def validate(self, data):
        # Valida se as senhas são iguais
        if data['password'] != data['password2']:
            raise serializers.ValidationError({"password2": "As senhas não coincidem."})
        
        # Valida se o token é válido
        if not Profissional.objects.filter(token_convite=data['token_convite'], status='pendente').exists():
            raise serializers.ValidationError({"token_convite": "Convite inválido ou já utilizado."})

        return data

    def create(self, validated_data):
        token_convite = validated_data.get('token_convite')
        profissional = Profissional.objects.get(token_convite=token_convite)
        
        # 1. Cria o User
        user = User.objects.create_user(
            username=validated_data.get('email'),
            email=validated_data.get('email'),
            password=validated_data.get('password'),
            first_name=profissional.nome_completo
        )
        
        # --- A LÓGICA DE "PROMOÇÃO" AUTOMÁTICA QUE FALTAVA ---
        # 2. Promove o usuário a um membro da equipe (dá acesso ao dashboard)
        user.is_staff = True
        
        # 3. Adiciona o usuário ao grupo "Profissional"
        try:
            group = Group.objects.get(name='Profissional')
            user.groups.add(group)
        except Group.DoesNotExist:
            # Esta exceção não deve acontecer se criamos o grupo no admin,
            # mas é uma boa prática de segurança.
            # Podemos imprimir um aviso no console do servidor.
            print("AVISO: O grupo 'Profissional' não foi encontrado. Crie-o no painel de administração.")
            pass 

        user.save() # Salva as novas permissões (is_staff e o grupo)
        
        # 4. Vincula o User ao perfil Profissional e ativa o status
        profissional.usuario = user
        profissional.status = 'ativo'
        profissional.save()
        
        # O resto da lógica para criar e retornar o token continua igual
        token = Token.objects.create(user=user)
        
        validated_data['user'] = UserSerializer(user).data
        validated_data['token'] = token.key
        
        return validated_data

class ClienteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Cliente
        fields = ['nome_completo', 'telefone', 'token_convite']

class AgendamentoSerializer(serializers.ModelSerializer):
    cliente_nome = serializers.CharField(source='cliente.nome', read_only=True)
    servicos_nomes = serializers.StringRelatedField(source='servicos', many=True, read_only=True)
    status = serializers.CharField(source='get_status_display', read_only=True)
    status_key = serializers.CharField(source='status', read_only=True)
    valor_total = serializers.SerializerMethodField()

    servicos = serializers.PrimaryKeyRelatedField(queryset=Servico.objects.all(), many=True)
    profissional = serializers.PrimaryKeyRelatedField(queryset=Profissional.objects.all(), allow_null=True, required=False)
    
    # Campos virtuais para escrita
    nome_cliente = serializers.CharField(write_only=True, required=False, allow_blank=True)
    telefone_cliente = serializers.CharField(write_only=True, required=False, allow_blank=True)
    cupom = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = Agendamento
        fields = [
            'id', 'cliente_nome', 'servicos_nomes', 'data_hora', 'status', 'status_key', 
            'valor_total', 'subtotal', 'desconto', 'valor_final', 'profissional', 'servicos', # Adicionando todos os campos
            'nome_cliente', 'telefone_cliente', 'cupom'
        ]
        read_only_fields = ['subtotal', 'desconto', 'valor_final']

    def get_valor_total(self, obj):
        return obj.valor_final

    def validate_data_hora(self, value):
        if value < timezone.now():
            raise serializers.ValidationError("Não é possível agendar um horário no passado.")
        return value

    def create(self, validated_data):
        servicos_data = validated_data.pop('servicos')
        cupom_codigo = validated_data.pop('cupom', None)
        profissional_selecionado = validated_data.pop('profissional', None)
        user = self.context['request'].user
        cliente = None

        if user.is_authenticated:
            try:
                cliente = Cliente.objects.get(usuario=user)
            except Cliente.DoesNotExist:
                raise serializers.ValidationError("Perfil de cliente não encontrado para este usuário.")
        else:
            telefone = validated_data.pop('telefone_cliente')
            nome = validated_data.pop('nome_cliente')
            if not telefone or not nome:
                raise serializers.ValidationError("Nome e telefone são obrigatórios para agendamentos sem login.")
            cliente, created = Cliente.objects.get_or_create(telefone=telefone, defaults={'nome': nome})

        subtotal = sum(s.preco for s in servicos_data)
        desconto = 0
        progresso_usado = None

        if cupom_codigo:
            try:
                progresso = ProgressoFidelidadeCliente.objects.get(
                    cupom_recompensa=cupom_codigo, cliente=cliente, recompensa_resgatada=False
                )
                programa = progresso.programa
                if programa.tipo_recompensa == 'desconto_pct':
                    desconto = subtotal * (programa.recompensa_valor / 100)
                elif programa.tipo_recompensa == 'desconto_valor':
                    desconto = programa.recompensa_valor
                elif programa.tipo_recompensa == 'servico_gratis' and programa.recompensa_servico_gratis:
                    desconto = programa.recompensa_servico_gratis.preco
                
                progresso.recompensa_resgatada = True
                progresso.pontos_atuais = 0
                progresso.cupom_recompensa = None
                progresso.save()
                progresso_usado = progresso
            except ProgressoFidelidadeCliente.DoesNotExist:
                raise serializers.ValidationError({"cupom": "Cupom inválido, expirado ou não pertencente a este cliente."})

        valor_final = subtotal - desconto

        if profissional_selecionado:
            validated_data['profissional'] = profissional_selecionado
        else:
            data_hora = validated_data.get('data_hora')
            profissionais_ocupados_ids = Agendamento.objects.filter(data_hora=data_hora, status__in=['agendado', 'confirmado']).values_list('profissional__id', flat=True)
            profissionais_disponiveis = Profissional.objects.filter(status='ativo').exclude(id__in=profissionais_ocupados_ids)
            if not profissionais_disponiveis.exists():
                raise serializers.ValidationError("Desculpe, nenhum profissional está disponível neste horário.")
            validated_data['profissional'] = random.choice(profissionais_disponiveis)
        
        agendamento = Agendamento.objects.create(
            cliente=cliente, 
            subtotal=subtotal,
            desconto=desconto,
            valor_final=valor_final,
            recompensa_utilizada=progresso_usado,
            **validated_data
        )
        agendamento.servicos.set(servicos_data)
        return agendamento
    
    # Adicionamos a validação de data_hora aqui também
    def validate_data_hora(self, value):
        if value < timezone.now():
            raise serializers.ValidationError("Não é possível agendar um horário no passado.")
        return value

class CustomRegisterSerializer(RegisterSerializer):
    nome = serializers.CharField(max_length=255)
    telefone = serializers.CharField(max_length=20)

    def validate(self, data):
        """Copia o email para o username antes da validação."""
        data['username'] = data.get('email', '')
        return data

    def save(self, request):
        """
        Cria o User e depois procura por um Cliente 'órfão' com o mesmo telefone
        para vinculá-lo à nova conta.
        """
        # 1. Cria o objeto User normalmente
        user = super().save(request)
        user.first_name = self.validated_data.get('nome', '')
        user.save()
        
        telefone = self.validated_data.get('telefone')
   
        cliente, created = Cliente.objects.update_or_create(
            telefone=telefone, 
            usuario__isnull=True,
            defaults={
                'nome': self.validated_data.get('nome', ''),
                'email': user.email,
                'usuario': user
            }
        )
        
        return user

class UserSerializer(serializers.ModelSerializer):
    groups = serializers.StringRelatedField(many=True)

    class Meta:
        model = User
        # Adicione 'groups' à lista de campos
        fields = ['id', 'email', 'first_name', 'last_name', 'is_superuser', 'is_staff', 'groups']

class HorarioFuncionamentoSerializer(serializers.ModelSerializer):
    class Meta:
        model = HorarioFuncionamento
        fields = '__all__'

class BloqueioSerializer(serializers.ModelSerializer):
    # Para mostrar o nome do profissional na listagem, em vez do ID
    profissional_nome = serializers.CharField(source='profissional.nome_completo', read_only=True, default=None)

    class Meta:
        model = Bloqueio
        # Incluímos o campo virtual 'profissional_nome'
        fields = ['id', 'profissional', 'profissional_nome', 'inicio', 'fim', 'motivo']

class ProfissionalUpdateSerializer(serializers.ModelSerializer):
    """Serializer para ATUALIZAR um profissional existente."""
    class Meta:
        model = Profissional
        # Apenas os campos que o admin pode editar em um profissional existente
        fields = ['nome_completo', 'telefone', 'hora_almoco_inicio', 'hora_almoco_fim', 'status']

class ProgramaFidelidadeSerializer(serializers.ModelSerializer):
    """Serializer para gerenciar os Programas de Fidelidade."""
    
    # Para mostrar os nomes dos serviços na listagem, em vez dos IDs
    servicos_participantes_nomes = serializers.StringRelatedField(
        source='servicos_participantes', 
        many=True, 
        read_only=True
    )

    class Meta:
        model = ProgramaFidelidade
        fields = [
            'id', 'nome', 'descricao', 'pontos_necessarios',
            'tipo_recompensa', 'recompensa_servico_gratis', 'recompensa_valor',
            'status',
            'data_criacao',
            'servicos_participantes',
            'servicos_participantes_nomes'
        ]
        extra_kwargs = {
            'servicos_participantes': {'write_only': True, 'required': True}
        }


class ProgressoFidelidadeSerializer(serializers.ModelSerializer):
    """Serializer para mostrar o progresso de um cliente em um programa."""
    
    programa = ProgramaFidelidadeSerializer(read_only=True)

    class Meta:
        model = ProgressoFidelidadeCliente
        # --- A CORREÇÃO ESTÁ AQUI ---
        fields = ['id', 'programa', 'pontos_atuais', 'cupom_recompensa']