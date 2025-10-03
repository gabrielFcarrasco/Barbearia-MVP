from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ServicoViewSet, AgendamentoViewSet, HorariosDisponiveisView, ProfissionalViewSet, ProfissionalFinalizeView, HorarioFuncionamentoViewSet, BloqueioViewSet, RelatorioFinanceiroView, ProgramaFidelidadeViewSet, MeuProgressoFidelidadeView

router = DefaultRouter()
router.register(r'servicos', ServicoViewSet, basename='servico')
router.register(r'agendamentos', AgendamentoViewSet, basename='agendamento')
router.register(r'profissionais', ProfissionalViewSet, basename='profissional')
router.register(r'horarios-funcionamento', HorarioFuncionamentoViewSet, basename='horariofuncionamento')
router.register(r'bloqueios', BloqueioViewSet, basename='bloqueio')
router.register(r'programas-fidelidade', ProgramaFidelidadeViewSet, basename='programafidelidade')


urlpatterns = [
    path('profissionais/finalizar-cadastro/', ProfissionalFinalizeView.as_view(), name='profissional-finalize'),
    path('horarios-disponiveis/', HorariosDisponiveisView.as_view(), name='horarios-disponiveis'),
    path('relatorio-financeiro/', RelatorioFinanceiroView.as_view(), name='relatorio-financeiro'),
    path('meu-progresso-fidelidade/', MeuProgressoFidelidadeView.as_view(), name='meu-progresso-fidelidade'),
    path('', include(router.urls)),
]