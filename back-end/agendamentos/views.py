# Imports do Python
from datetime import datetime, timedelta
import random

# Imports do Django
from django.utils import timezone
from django.contrib.auth.models import User, Group
from django.db.models import Sum, Count, Q


# Imports de bibliotecas de terceiros (DRF)
from rest_framework import viewsets, status, generics
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.authtoken.models import Token
from rest_framework import filters
from django_filters.rest_framework import DjangoFilterBackend

# Imports da Aplicação Local
from .models import Agendamento, Cliente, Profissional, Servico, HorarioFuncionamento, Bloqueio, ProgramaFidelidade, ProgressoFidelidadeCliente, Promocao
from .permissions import CanManageAppointment, IsDonoOrDev
from .serializers import (
    AgendamentoSerializer,
    ProfissionalInviteSerializer,
    ProfissionalListSerializer,
    ServicoSerializer,
    UserSerializer,
    ProfissionalFinalizeSerializer,
    HorarioFuncionamentoSerializer,
    BloqueioSerializer,
    ProfissionalUpdateSerializer,
    ProgramaFidelidadeSerializer,
    ProgressoFidelidadeSerializer,
    
)


class ServicoViewSet(viewsets.ModelViewSet):
    queryset = Servico.objects.all()
    serializer_class = ServicoSerializer
    def get_permissions(self):
        if self.action in ['list', 'retrieve']: self.permission_classes = [AllowAny]
        else: self.permission_classes = [IsDonoOrDev]
        return super().get_permissions()


class ProfissionalViewSet(viewsets.ModelViewSet):
    queryset = Profissional.objects.all().order_by('nome_completo')
    def get_serializer_class(self):
        if self.action in ['update', 'partial_update']: return ProfissionalUpdateSerializer
        elif self.action == 'create': return ProfissionalInviteSerializer
        return ProfissionalListSerializer
    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
             # A lista de profissionais só deve mostrar os que estão ativos para o cliente
            self.queryset = Profissional.objects.filter(status='ativo').order_by('nome_completo')
            self.permission_classes = [AllowAny]
        else:
            self.queryset = Profissional.objects.all().order_by('nome_completo')
            self.permission_classes = [IsDonoOrDev]
        return super().get_permissions()


class HorarioFuncionamentoViewSet(viewsets.ModelViewSet):
    queryset = HorarioFuncionamento.objects.all().order_by('dia_da_semana')
    serializer_class = HorarioFuncionamentoSerializer
    def get_permissions(self):
        if self.action in ['list', 'retrieve']: self.permission_classes = [AllowAny]
        else: self.permission_classes = [IsDonoOrDev]
        return super().get_permissions()


class BloqueioViewSet(viewsets.ModelViewSet):
    queryset = Bloqueio.objects.all().order_by('-inicio')
    serializer_class = BloqueioSerializer
    def get_permissions(self):
        if self.action in ['list', 'retrieve']: self.permission_classes = [AllowAny]
        else: self.permission_classes = [IsDonoOrDev]
        return super().get_permissions()

class ProgramaFidelidadeViewSet(viewsets.ModelViewSet):
    queryset = ProgramaFidelidade.objects.all().order_by('-data_criacao')
    serializer_class = ProgramaFidelidadeSerializer
    permission_classes = [IsDonoOrDev]

class MeuProgressoFidelidadeView(generics.ListAPIView):
    serializer_class = ProgressoFidelidadeSerializer
    permission_classes = [IsAuthenticated] # Apenas o usuário logado pode ver

    def get_queryset(self):
        # Retorna apenas os progressos associados ao cliente do usuário logado
        if hasattr(self.request.user, 'cliente'):
            return ProgressoFidelidadeCliente.objects.filter(cliente=self.request.user.cliente)
        return ProgressoFidelidadeCliente.objects.none()

class AgendamentoViewSet(viewsets.ModelViewSet):
    serializer_class = AgendamentoSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['status']
    search_fields = ['cliente__nome', 'cliente__telefone']
    
    def get_queryset(self):
        user = self.request.user
        queryset = Agendamento.objects.none()
        if user.is_superuser or user.groups.filter(name__in=['Dono', 'Dev']).exists():
            queryset = Agendamento.objects.all()
        elif user.is_staff and hasattr(user, 'profissional'):
            queryset = Agendamento.objects.filter(profissional=user.profissional)
        elif user.is_authenticated and hasattr(user, 'cliente'):
            return Agendamento.objects.filter(cliente=user.cliente).order_by('-data_hora')
        if user.is_staff:
            data_str = self.request.query_params.get('data')
            if data_str:
                try:
                    data = datetime.strptime(data_str, '%Y-%m-%d').date()
                    tz = timezone.get_current_timezone()
                    start_of_day = timezone.make_aware(datetime.combine(data, datetime.min.time()), tz)
                    end_of_day = timezone.make_aware(datetime.combine(data, datetime.max.time()), tz)
                    queryset = queryset.filter(data_hora__range=(start_of_day, end_of_day))
                except ValueError: return Agendamento.objects.none()
            return queryset.order_by('data_hora')
        return queryset

    def get_permissions(self):
        if self.action == 'create': self.permission_classes = [AllowAny]
        else: self.permission_classes = [IsAuthenticated, CanManageAppointment]
        return super().get_permissions()

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        agendamento = self.get_object()
        agendamento.status = 'cancelado_pelo_cliente'
        agendamento.save()
        return Response(self.get_serializer(agendamento).data)

    @action(detail=True, methods=['post'])
    def concluir(self, request, pk=None):
        agendamento = self.get_object()
        
    @action(detail=True, methods=['post'])
    def concluir(self, request, pk=None):
        agendamento = self.get_object()
        
        if agendamento.status not in ['agendado', 'confirmado']:
            return Response({'error': 'Apenas agendamentos agendados ou confirmados podem ser concluídos.'}, status=status.HTTP_400_BAD_REQUEST)
            
        # Marcamos como concluído primeiro
        agendamento.status = 'concluido'
        agendamento.save()

        # --- LÓGICA DE PONTUAÇÃO E GERAÇÃO DE CUPOM REVISADA ---
        cliente = agendamento.cliente
        servicos_do_agendamento = agendamento.servicos.all()
        programas_ativos = ProgramaFidelidade.objects.filter(status__in=['ativo', 'suspenso'])

        for programa in programas_ativos:
            servicos_participantes = programa.servicos_participantes.all()
            if any(servico in servicos_participantes for servico in servicos_do_agendamento):
                
                progresso, created = ProgressoFidelidadeCliente.objects.get_or_create(
                    cliente=cliente, programa=programa
                )

                if progresso.recompensa_resgatada:
                    progresso.pontos_atuais = 0
                    progresso.recompensa_resgatada = False
                    progresso.cupom_recompensa = None

                progresso.pontos_atuais += 1
                
                # Verificamos se a meta foi atingida E se um cupom já não existe
                if progresso.pontos_atuais >= programa.pontos_necessarios and not progresso.cupom_recompensa:
                    # Gera um código único e mais difícil de adivinhar
                    codigo = f"FID-{cliente.id}-{programa.id}-{random.randint(1000, 9999)}"
                    progresso.cupom_recompensa = codigo
                    print(f"CUPOM GERADO: {progresso.cupom_recompensa} para {cliente.nome}")

                progresso.save()
                print(f"Ponto computado para {cliente.nome}. Pontos: {progresso.pontos_atuais}/{programa.pontos_necessarios}")
                break
        
        return Response({'status': 'agendamento concluído e pontos (se aplicável) computados.'})

    @action(detail=True, methods=['post'])
    def cancelar_admin(self, request, pk=None):
        agendamento = self.get_object()
        agendamento.status = 'cancelado'
        agendamento.save()
        return Response({'status': 'agendamento cancelado pelo admin'})

    @action(detail=True, methods=['get'])
    def ver_contato(self, request, pk=None):
        agendamento = self.get_object()
        contato = {'nome': agendamento.cliente.nome, 'telefone': agendamento.cliente.telefone, 'email': agendamento.cliente.email}
        return Response(contato)


class HorariosDisponiveisView(APIView):
    permission_classes = [AllowAny]
    def get(self, request, *args, **kwargs):
        try:
            data_str = request.query_params.get('data')
            servico_ids = request.query_params.getlist('servico_id')
            profissional_id = request.query_params.get('profissional_id')
            if not all([data_str, servico_ids]):
                return Response({"erro": "Parâmetros 'data' e 'servico_id' são obrigatórios."}, status=status.HTTP_400_BAD_REQUEST)
            data = datetime.strptime(data_str, '%Y-%m-%d').date()
            servicos = Servico.objects.filter(id__in=servico_ids)
            if len(servicos) != len(servico_ids): raise ValueError("IDs de serviço inválidos.")
            total_duracao_minutos = sum(s.duracao_minutos for s in servicos)
            duracao_total = timedelta(minutes=total_duracao_minutos)
        except (ValueError, Servico.DoesNotExist):
            return Response({"erro": "Parâmetros inválidos."}, status=status.HTTP_400_BAD_REQUEST)

        dia_da_semana = data.weekday()
        try:
            horario_funcionamento = HorarioFuncionamento.objects.get(dia_da_semana=dia_da_semana)
            if not horario_funcionamento.aberto: return Response([])
            tz = timezone.get_current_timezone()
            horario_abertura = timezone.make_aware(datetime.combine(data, horario_funcionamento.hora_abertura), tz)
            horario_fechamento = timezone.make_aware(datetime.combine(data, horario_funcionamento.hora_fechamento), tz)
        except HorarioFuncionamento.DoesNotExist:
            return Response([])

        profissionais_a_verificar = Profissional.objects.filter(status='ativo')
        if profissional_id:
            profissionais_a_verificar = profissionais_a_verificar.filter(id=profissional_id)
        slots_finais = set()
        agora = timezone.localtime(timezone.now())
        
        for profissional in profissionais_a_verificar:
            horarios_ocupados = []
            if profissional.hora_almoco_inicio and profissional.hora_almoco_fim:
                horarios_ocupados.append((timezone.make_aware(datetime.combine(data, profissional.hora_almoco_inicio), tz), timezone.make_aware(datetime.combine(data, profissional.hora_almoco_fim), tz)))
            bloqueios = Bloqueio.objects.filter(inicio__date__lte=data, fim__date__gte=data).filter(Q(profissional=profissional) | Q(profissional__isnull=True))
            for bloqueio in bloqueios:
                horarios_ocupados.append((bloqueio.inicio, bloqueio.fim))
            agendamentos_do_dia = Agendamento.objects.filter(profissional=profissional, data_hora__date=data, status__in=['agendado', 'confirmado'])
            for agendamento in agendamentos_do_dia:
                duracao_ag_existente = sum(s.duracao_minutos for s in agendamento.servicos.all())
                horarios_ocupados.append((agendamento.data_hora, agendamento.data_hora + timedelta(minutes=duracao_ag_existente)))
            slot_atual = horario_abertura
            if data == agora.date() and slot_atual < agora: slot_atual = agora
            while slot_atual + duracao_total <= horario_fechamento:
                if slot_atual.minute % 15 != 0:
                    minutos_para_arredondar = 15 - (slot_atual.minute % 15)
                    slot_atual += timedelta(minutes=minutos_para_arredondar)
                    slot_atual = slot_atual.replace(second=0, microsecond=0)
                slot_fim = slot_atual + duracao_total
                slot_ocupado = False
                for inicio_ocupado, fim_ocupado in horarios_ocupados:
                    if slot_atual < fim_ocupado and slot_fim > inicio_ocupado:
                        slot_ocupado = True
                        break
                if not slot_ocupado:
                    slots_finais.add(slot_atual.strftime('%H:%M'))
                slot_atual += timedelta(minutes=15)
        return Response(sorted(list(slots_finais)))


class ProfissionalFinalizeView(generics.GenericAPIView):
    serializer_class = ProfissionalFinalizeSerializer
    permission_classes = [AllowAny]
    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profissional = serializer.save()
        token, created = Token.objects.get_or_create(user=profissional.usuario)
        return Response({ "user": UserSerializer(profissional.usuario).data, "token": token.key }, status=status.HTTP_201_CREATED)


class RelatorioFinanceiroView(APIView):
    permission_classes = [IsAdminUser]
    def get(self, request, *args, **kwargs):
        user = request.user
        data_inicio_str = request.query_params.get('data_inicio')
        data_fim_str = request.query_params.get('data_fim')
        profissional_id = request.query_params.get('profissional_id')
        if not data_inicio_str or not data_fim_str:
            return Response({"erro": "Parâmetros 'data_inicio' e 'data_fim' são obrigatórios."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            data_inicio = datetime.strptime(data_inicio_str, '%Y-%m-%d').date()
            data_fim = datetime.strptime(data_fim_str, '%Y-%m-%d').date()
        except ValueError:
            return Response({"erro": "Formato de data inválido. Use AAAA-MM-DD."}, status=status.HTTP_400_BAD_REQUEST)
        agendamentos_concluidos = Agendamento.objects.filter(status='concluido', data_hora__date__range=(data_inicio, data_fim))
        if not (user.is_superuser or user.groups.filter(name__in=['Dono', 'Dev']).exists()):
            if hasattr(user, 'profissional'):
                agendamentos_concluidos = agendamentos_concluidos.filter(profissional=user.profissional)
        elif profissional_id:
            try:
                agendamentos_concluidos = agendamentos_concluidos.filter(profissional_id=profissional_id)
            except ValueError:
                return Response({"erro": "ID de profissional inválido."}, status=status.HTTP_400_BAD_REQUEST)
        total_geral = agendamentos_concluidos.aggregate(faturamento_total=Sum('servicos__preco'), total_agendamentos=Count('id'))
        faturamento_por_profissional = agendamentos_concluidos.values('profissional__nome_completo').annotate(faturamento=Sum('servicos__preco'), agendamentos=Count('id')).order_by('-faturamento')
        faturamento_por_servico = agendamentos_concluidos.values('servicos__nome').annotate(faturamento=Sum('servicos__preco'), quantidade=Count('servicos__id')).order_by('-faturamento')
        resposta = {
            'periodo': { 'inicio': data_inicio, 'fim': data_fim },
            'geral': { 'faturamento_total': total_geral['faturamento_total'] or 0, 'total_agendamentos': total_geral['total_agendamentos'] or 0, },
            'detalhado_por_profissional': list(faturamento_por_profissional),
            'detalhado_por_servico': list(faturamento_por_servico)
        }
        return Response(resposta)

class ProgramaFidelidadeViewSet(viewsets.ModelViewSet):
    """
    Endpoint para o admin gerenciar os Programas de Fidelidade.
    """
    queryset = ProgramaFidelidade.objects.all().order_by('-data_criacao')
    serializer_class = ProgramaFidelidadeSerializer
    permission_classes = [IsDonoOrDev]