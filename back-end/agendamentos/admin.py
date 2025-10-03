from django.contrib import admin
from .models import Servico, Profissional, Cliente, Agendamento, ProgramaFidelidade, ProgressoFidelidadeCliente, HorarioFuncionamento, Bloqueio

# --- Definições Customizadas para o Admin ---

@admin.register(Servico)
class ServicoAdmin(admin.ModelAdmin):
    list_display = ('id', 'nome', 'preco', 'duracao_minutos')

@admin.register(Cliente)
class ClienteAdmin(admin.ModelAdmin):
    list_display = ('id', 'nome', 'telefone', 'email', 'usuario')
    search_fields = ('nome', 'telefone', 'email')

@admin.register(Profissional)
class ProfissionalAdmin(admin.ModelAdmin):
    list_display = ('id', 'nome_completo', 'get_email', 'telefone', 'status')
    list_filter = ('status',)
    search_fields = ('nome_completo', 'telefone', 'usuario__email')

    @admin.display(description='Email')
    def get_email(self, obj):
        if obj.usuario:
            return obj.usuario.email
        return "N/A"

@admin.register(Agendamento)
class AgendamentoAdmin(admin.ModelAdmin):
    list_display = ('id', 'cliente', 'data_hora', 'get_servicos', 'profissional', 'status')
    list_filter = ('status', 'data_hora', 'profissional')
    search_fields = ('cliente__nome', 'profissional__nome_completo')
    
    @admin.display(description='Serviços')
    def get_servicos(self, obj):
        return ", ".join([s.nome for s in obj.servicos.all()])

@admin.register(ProgramaFidelidade)
class ProgramaFidelidadeAdmin(admin.ModelAdmin):
    list_display = ('nome', 'status', 'pontos_necessarios', 'tipo_recompensa')
    list_filter = ('status', 'tipo_recompensa')
    search_fields = ('nome',)

@admin.register(ProgressoFidelidadeCliente)
class ProgressoFidelidadeClienteAdmin(admin.ModelAdmin):
    list_display = ('cliente', 'programa', 'pontos_atuais', 'recompensa_resgatada')
    list_filter = ('programa', 'recompensa_resgatada')
    search_fields = ('cliente__nome',)

# --- REGISTROS PARA OS OUTROS MODELOS ---
admin.site.register(HorarioFuncionamento)
admin.site.register(Bloqueio)