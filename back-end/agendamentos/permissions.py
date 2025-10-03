from rest_framework.permissions import BasePermission

class CanManageAppointment(BasePermission):
    """
    Permissão granular para gerenciar um agendamento específico.
    """
    def has_object_permission(self, request, view, obj):
        user = request.user
        if not user.is_authenticated:
            return False

        # Superusuários, Donos e Devs podem gerenciar QUALQUER agendamento.
        if user.is_superuser or user.groups.filter(name__in=['Dono', 'Dev']).exists():
            return True
        
        # Profissionais (staff) podem gerenciar agendamentos que são DELES.
        if user.is_staff and hasattr(user, 'profissional'):
            return obj.profissional == user.profissional
        
        # Clientes podem gerenciar agendamentos que são DELES.
        if hasattr(user, 'cliente'):
            return obj.cliente == user.cliente

        return False


class IsDonoOrDev(BasePermission):
    """
    Permissão que só permite acesso a Donos ou Devs.
    (Esta classe continua como está)
    """
    def has_permission(self, request, view):
        return (
            request.user and
            request.user.is_authenticated and (
                request.user.is_superuser or
                request.user.groups.filter(name__in=['Dono', 'Dev']).exists()
            )
        )