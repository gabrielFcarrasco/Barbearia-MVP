# No arquivo 0004_popular_horarios.py (ou similar)
from django.db import migrations

def popular_horarios(apps, schema_editor):
    HorarioFuncionamento = apps.get_model('agendamentos', 'HorarioFuncionamento')
    dias_da_semana = range(7) # 0=Segunda, 6=Domingo

    for dia in dias_da_semana:
        # Cria um horário padrão para cada dia (ex: 9h-18h, fechado no domingo)
        HorarioFuncionamento.objects.create(
            dia_da_semana=dia,
            hora_abertura='09:00:00',
            hora_fechamento='18:00:00',
            aberto=(dia != 6) # Aberto todos os dias, exceto domingo (6)
        )

class Migration(migrations.Migration):
    dependencies = [
        ('agendamentos', '0003_horariofuncionamento_bloqueio'), # Garanta que este é o nome da sua migração anterior
    ]
    operations = [
        migrations.RunPython(popular_horarios),
    ]