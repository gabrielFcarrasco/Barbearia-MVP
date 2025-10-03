from django.db import models
from django.contrib.auth.models import User # Importamos o modelo de Usuário padrão do Django
import uuid

# --- Modelo para os Serviços Oferecidos ---
class Servico(models.Model):
    nome = models.CharField(max_length=100)
    descricao = models.TextField(blank=True)
    duracao_minutos = models.IntegerField(default=30) # Duração padrão de 30 minutos
    preco = models.DecimalField(max_digits=6, decimal_places=2)

    def __str__(self):
        return self.nome

# --- Modelo para os Profissionais ---
class Profissional(models.Model):
    STATUS_CHOICES = (
        ('pendente', 'Pendente'),
        ('ativo', 'Ativo'),
    )
    
    # O 'usuario' continua opcional
    usuario = models.OneToOneField(User, on_delete=models.CASCADE, null=True, blank=True)
    
    # Nome e telefone agora são obrigatórios no pré-cadastro
    nome_completo = models.CharField(max_length=255)
    telefone = models.CharField(max_length=20, unique=True)
    
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pendente')
    
    # A versão correta, segura e única do token de convite
    token_convite = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
   
    hora_almoco_inicio = models.TimeField(null=True, blank=True)
    hora_almoco_fim = models.TimeField(null=True, blank=True)
    
    def __str__(self):
        return self.nome_completo
# --- Modelo para os Clientes ---
class Cliente(models.Model):
    nome = models.CharField(max_length=255)
    # Usamos CharField para o telefone para manter formatações como '+' e '()'
    # unique=True garante que não teremos dois clientes com o mesmo telefone (nosso identificador principal)
    telefone = models.CharField(max_length=20, unique=True)
    email = models.EmailField(unique=True, null=True, blank=True) # E-mail é opcional
    
    # Para o login opcional. Se o cliente não tem conta, este campo fica nulo.
    usuario = models.OneToOneField(User, on_delete=models.SET_NULL, null=True, blank=True)

    def __str__(self):
        return f"{self.nome} - {self.telefone}"

# --- Modelo para as Promoções ---
class Promocao(models.Model):
    descricao = models.CharField(max_length=255)
    desconto_percentual = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    ativa = models.BooleanField(default=True)
    # Regras mais complexas podem ser adicionadas aqui no futuro
    
    def __str__(self):
        return self.descricao

# --- Modelo Principal: Agendamento ---
class Agendamento(models.Model):
    # Definimos os status possíveis para evitar erros de digitação.
    STATUS_CHOICES = [
        ('agendado', 'Agendado'),
        ('confirmado', 'Confirmado'),
        ('concluido', 'Concluído'),
        ('cancelado', 'Cancelado'),
        ('cancelado_pelo_cliente', 'Cancelado pelo Cliente'),
    ]

    cliente = models.ForeignKey(Cliente, on_delete=models.CASCADE, related_name='agendamentos')
    profissional = models.ForeignKey(Profissional, on_delete=models.SET_NULL, null=True)
    servicos = models.ManyToManyField(Servico)
    data_hora = models.DateTimeField()
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='agendado')
    observacoes = models.TextField(blank=True) # Campo opcional para o cliente
    promocao_aplicada = models.ForeignKey(Promocao, on_delete=models.SET_NULL, null=True, blank=True)
    subtotal = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    desconto = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    valor_final = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    recompensa_utilizada = models.ForeignKey('ProgressoFidelidadeCliente', on_delete=models.SET_NULL, null=True, blank=True)
    
    class Meta:
        # Garante que um profissional não possa ter dois agendamentos no mesmo horário.
        unique_together = ('profissional', 'data_hora')
        ordering = ['data_hora'] # Ordena os agendamentos por data por padrão

    def __str__(self):
        return f"Agendamento para {self.cliente.nome} em {self.data_hora.strftime('%d/%m/%Y às %H:%M')}"

class HorarioFuncionamento(models.Model):
    DIA_DA_SEMANA_CHOICES = (
        (0, 'Segunda-feira'),
        (1, 'Terça-feira'),
        (2, 'Quarta-feira'),
        (3, 'Quinta-feira'),
        (4, 'Sexta-feira'),
        (5, 'Sábado'),
        (6, 'Domingo'),
    )
    
    dia_da_semana = models.IntegerField(choices=DIA_DA_SEMANA_CHOICES, unique=True)
    hora_abertura = models.TimeField()
    hora_fechamento = models.TimeField()
    aberto = models.BooleanField(default=True)

    def __str__(self):
        if self.aberto:
            return f"{self.get_dia_da_semana_display()}: {self.hora_abertura.strftime('%H:%M')} - {self.hora_fechamento.strftime('%H:%M')}"
        return f"{self.get_dia_da_semana_display()}: Fechado"


class Bloqueio(models.Model):
    MOTIVO_CHOICES = (
        ('ferias', 'Férias'),
        ('feriado', 'Feriado'),
        ('evento', 'Evento/Pausa'),
        ('outro', 'Outro'),
    )

    # Se 'profissional' for nulo, o bloqueio se aplica a toda a barbearia
    profissional = models.ForeignKey(Profissional, on_delete=models.CASCADE, null=True, blank=True)
    inicio = models.DateTimeField()
    fim = models.DateTimeField()
    motivo = models.CharField(max_length=20, choices=MOTIVO_CHOICES, default='outro')
    
    def __str__(self):
        if self.profissional:
            return f"Bloqueio para {self.profissional.nome_completo} ({self.get_motivo_display()})"
        return f"Bloqueio geral ({self.get_motivo_display()})"
    
class ProgramaFidelidade(models.Model):
    RECOMPENSA_CHOICES = (
        ('servico_gratis', 'Serviço Grátis'),
        ('desconto_pct', 'Desconto em Porcentagem'),
        ('desconto_valor', 'Desconto em Valor Fixo'),
    )

    STATUS_CHOICES = (
        ('ativo', 'Ativo'),       
        ('suspenso', 'Suspenso'),   
        ('arquivado', 'Arquivado'),
    )

    nome = models.CharField(max_length=100)
    descricao = models.TextField(blank=True)
    servicos_participantes = models.ManyToManyField(Servico, help_text="Quais serviços contam pontos para este programa.")
    pontos_necessarios = models.PositiveIntegerField(default=10)
    
    # Regras da Recompensa
    tipo_recompensa = models.CharField(max_length=20, choices=RECOMPENSA_CHOICES)
    # Se a recompensa for um serviço, qual?
    recompensa_servico_gratis = models.ForeignKey(Servico, on_delete=models.SET_NULL, null=True, blank=True, related_name='programa_recompensa')
    # Se for desconto, qual o valor? (ex: 20 para 20% ou 10.00 para R$10)
    recompensa_valor = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    # Controle de versionamento e ativação
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='ativo')
    
    data_criacao = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return "{self.nome} ({self.get_status_display()})"


class ProgressoFidelidadeCliente(models.Model):
    cliente = models.ForeignKey(Cliente, on_delete=models.CASCADE, related_name='progressos_fidelidade')
    programa = models.ForeignKey(ProgramaFidelidade, on_delete=models.CASCADE)
    pontos_atuais = models.PositiveIntegerField(default=0)
    cupom_recompensa = models.CharField(max_length=20, null=True, blank=True, unique=True)
    recompensa_resgatada = models.BooleanField(default=False)
    
    class Meta:
        # Garante que um cliente só pode ter um progresso por programa
        unique_together = ('cliente', 'programa')

    def __str__(self):
        return f"Progresso de {self.cliente.nome} no programa '{self.programa.nome}'"