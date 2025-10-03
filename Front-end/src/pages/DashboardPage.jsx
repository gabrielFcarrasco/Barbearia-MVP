import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import Modal from 'react-modal';
import DataSelector from '../components/DataSelector';
import HorariosLista from '../components/HorariosLista';

const formatDate = (date) => date.toISOString().slice(0, 10);

Modal.setAppElement('#root');

const statusMap = {
  agendado: { text: 'Agendado', className: 'status-agendado' },
  confirmado: { text: 'Confirmado', className: 'status-concluido' },
  concluido: { text: 'Concluído', className: 'status-concluido' },
  cancelado: { text: 'Cancelado', className: 'status-cancelado' },
  cancelado_pelo_cliente: { text: 'Cancelado por Você', className: 'status-cancelado' }
};

function DashboardPage() {
  const { authToken, user, isLoading: isAuthLoading } = useAuth();
  const [dataSelecionada, setDataSelecionada] = useState(new Date());
  const [agendamentos, setAgendamentos] = useState([]);
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [statusFiltro, setStatusFiltro] = useState('');
  const [termoBusca, setTermoBusca] = useState('');

  // State for the Edit Modal
  const [todosOsServicos, setTodosOsServicos] = useState([]);
  const [modalIsOpen, setModalIsOpen] = useState(false);
  const [editingAgendamento, setEditingAgendamento] = useState(null);
  const [formState, setFormState] = useState({ servicos: [], data_hora: '', novoHorario: '' });
  const [horariosDisponiveisModal, setHorariosDisponiveisModal] = useState([]);

  const fetchAgendamentos = (data, status, busca) => {
    setIsPageLoading(true);
    let url = `${import.meta.env.VITE_API_BASE_URL}/agendamentos/?`;

    if (busca) {
      url += `search=${busca}`;
    } else {
      const dataFormatada = formatDate(data);
      url += `data=${dataFormatada}`;
      if (status) {
        url += `&status=${status}`;
      }
    }
    
    fetch(url, { headers: { 'Authorization': `Token ${authToken}` } })
      .then(res => res.json())
      .then(data => setAgendamentos(data))
      .catch(err => console.error("Erro ao buscar agendamentos para o dashboard:", err))
      .finally(() => setIsPageLoading(false));
  };

  // Effect to fetch all services (for the edit modal)
  useEffect(() => {
    if (!isAuthLoading && authToken) {
        fetch(`${import.meta.env.VITE_API_BASE_URL}/servicos/`)
          .then(res => res.json())
          .then(data => setTodosOsServicos(data));
    }
  }, [isAuthLoading, authToken]);
  
  // Main effect to fetch appointments based on filters
  useEffect(() => {
    if (isAuthLoading) return;
    if (authToken) {
      const timer = setTimeout(() => {
        fetchAgendamentos(dataSelecionada, statusFiltro, termoBusca);
      }, 500); // Debounce to avoid too many requests while typing
      return () => clearTimeout(timer);
    } else {
      setIsPageLoading(false);
    }
  }, [dataSelecionada, authToken, isAuthLoading, statusFiltro, termoBusca]);

  // Effect to fetch available times for the edit modal
  useEffect(() => {
    if (formState.data_hora && editingAgendamento && formState.servicos.length > 0) {
      const idsDosServicos = formState.servicos.map(s => s.id);
      const servicosQuery = idsDosServicos.map(id => `servico_id=${id}`).join('&');
      const url = `${import.meta.env.VITE_API_BASE_URL}/horarios-disponiveis/?data=${formState.data_hora}&${servicosQuery}&profissional_id=${editingAgendamento.profissional}`;
      fetch(url).then(res => res.json()).then(setHorariosDisponiveisModal);
    } else {
      setHorariosDisponiveisModal([]);
    }
  }, [formState.data_hora, formState.servicos, editingAgendamento]);

  const mudarDia = (dias) => {
    setTermoBusca(''); 
    setStatusFiltro('');
    setDataSelecionada(prevData => {
      const novaData = new Date(prevData);
      novaData.setUTCDate(novaData.getUTCDate() + dias);
      return novaData;
    });
  };

  const handleAction = (id, actionType) => {
    if (!window.confirm(`Tem certeza que deseja marcar este agendamento como '${actionType === 'concluir' ? 'Concluído' : 'Cancelado'}'?`)) return;
    const actionUrl = `${import.meta.env.VITE_API_BASE_URL}/agendamentos/${id}/${actionType}/`;
    fetch(actionUrl, {
      method: 'POST',
      headers: { 'Authorization': `Token ${authToken}` }
    })
    .then(res => {
      if (!res.ok) throw new Error(`Falha ao executar a ação no agendamento.`);
      alert("Status atualizado com sucesso!");
      fetchAgendamentos(dataSelecionada, statusFiltro, termoBusca); // Refetch list to show update
    })
    .catch(err => alert(err.message));
  };
  
  const handleVerContato = (id) => {
    fetch(`${import.meta.env.VITE_API_BASE_URL}/agendamentos/${id}/ver_contato/`, {
        headers: { 'Authorization': `Token ${authToken}` }
    })
    .then(res => res.json())
    .then(data => {
        alert(`Contato do Cliente:\nNome: ${data.nome}\nTelefone: ${data.telefone}\nEmail: ${data.email || 'Não informado'}`);
    })
    .catch(err => alert("Não foi possível buscar o contato."));
  };

  const openEditModal = (agendamento) => {
    const servicosAtuais = todosOsServicos.filter(s => agendamento.servicos.includes(s.id));
    setEditingAgendamento(agendamento);
    setFormState({
      servicos: servicosAtuais,
      data_hora: agendamento.data_hora.slice(0, 10),
      novoHorario: agendamento.data_hora.slice(11, 16),
    });
    setModalIsOpen(true);
  };

  const closeEditModal = () => {
    setModalIsOpen(false);
    setEditingAgendamento(null);
    setFormState({ servicos: [], data_hora: '', novoHorario: '' });
    setHorariosDisponiveisModal([]);
  };
  
  const handleModalServicoChange = (e, servico) => {
    let servicosAtuais = formState.servicos;
    if (e.target.checked) servicosAtuais = [...servicosAtuais, servico];
    else servicosAtuais = servicosAtuais.filter(s => s.id !== servico.id);
    setFormState({...formState, servicos: servicosAtuais, novoHorario: ''});
  };
  
  const handleEditSubmit = (e) => {
    e.preventDefault();
    if (!formState.novoHorario) {
        alert("Por favor, selecione um novo horário.");
        return;
    }
    const idsDosServicos = formState.servicos.map(s => s.id);
    if (idsDosServicos.length === 0) {
      alert("Selecione pelo menos um serviço.");
      return;
    }
    const dadosAtualizados = {
      servicos: idsDosServicos,
      data_hora: `${formState.data_hora}T${formState.novoHorario}:00`,
    };

    fetch(`${import.meta.env.VITE_API_BASE_URL}/agendamentos/${editingAgendamento.id}/`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${authToken}` },
      body: JSON.stringify(dadosAtualizados)
    })
    .then(res => res.ok ? res.json() : Promise.reject('Falha ao atualizar.'))
    .then(() => {
      alert("Agendamento atualizado com sucesso!");
      closeEditModal();
      fetchAgendamentos(dataSelecionada, statusFiltro, termoBusca);
    })
    .catch(err => alert(err));
  };
  
  const totalDuracaoModal = formState.servicos.reduce((total, servico) => total + servico.duracao_minutos, 0);
  const totalPrecoModal = formState.servicos.reduce((total, servico) => total + parseFloat(servico.preco), 0);
  
  const canManageSystem = user?.is_superuser || user?.groups?.includes('Dono') || user?.groups?.includes('Dev');
  const isStaff = user?.is_staff === true;

  if (isAuthLoading) {
    return (
        <div>
            <h1>Dashboard do Profissional</h1>
            <p>Verificando autenticação...</p>
        </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <h1>Dashboard do Profissional</h1>
        {canManageSystem && (
          <div className='dashboard-actions'>
            <Link to="/dashboard/servicos" className="btn-remarcar">Gerenciar Serviços</Link>
            <Link to="/dashboard/profissionais" className="btn-remarcar" style={{marginLeft: '10px'}}>Gerenciar Equipe</Link>
            <Link to="/dashboard/horarios" className="btn-remarcar" style={{marginLeft: '10px'}}>Gerenciar Horários</Link>
            <Link to="/dashboard/bloqueios" className="btn-remarcar" style={{marginLeft: '10px'}}>Pausas Programadas</Link>
            <Link to="/dashboard/fidelidade" className="btn-remarcar" style={{marginLeft: '10px'}}>Fidelidade</Link>
            <Link to="/dashboard/financeiro" className="btn-confirmar" style={{marginLeft: '10px'}}>Financeiro</Link>
          </div>
        )}
      </div>

      <div className="filtros-dashboard" style={{ display: 'flex', gap: '1rem', margin: '1rem 0', flexWrap: 'wrap' }}>
        <input type="search" placeholder="Buscar por cliente..." value={termoBusca} onChange={e => setTermoBusca(e.target.value)} style={{flexGrow: 1}} />
        <select value={statusFiltro} onChange={e => { setStatusFiltro(e.target.value); setTermoBusca(''); }}>
            <option value="">Status Ativos</option>
            <option value="concluido">Concluído</option>
            <option value="cancelado_pelo_cliente">Cancelado pelo Cliente</option>
            <option value="cancelado">Cancelado (pelo Admin)</option>
        </select>
      </div>
      
      <div className="date-navigation" style={{ margin: '1rem 0', display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <button onClick={() => mudarDia(-1)} disabled={!!termoBusca}>&lt; Anterior</button>
        <input type="date" value={formatDate(dataSelecionada)} onChange={e => { setDataSelecionada(new Date(e.target.value.replace(/-/g, '/'))); setTermoBusca(''); }} disabled={!!termoBusca} />
        <button onClick={() => mudarDia(1)} disabled={!!termoBusca}>Próximo &gt;</button>
      </div>

      <h2>Resultados para {termoBusca ? `'${termoBusca}'` : dataSelecionada.toLocaleDateString('pt-BR', {timeZone: 'UTC'})}</h2>
      
      {isPageLoading ? <p>Carregando agendamentos...</p> : agendamentos.length === 0 ? <p>Nenhum agendamento encontrado para os filtros atuais.</p> : (
        agendamentos.map(ag => {
            const statusInfo = statusMap[ag.status_key] || { text: ag.status, className: '' };
            return (
                <div key={ag.id} className="agendamento-card">
                    <p><strong>Horário:</strong> {new Date(ag.data_hora).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit', timeZone: 'UTC'})}</p>
                    <p><strong>Cliente:</strong> {ag.cliente_nome}</p>
                    <p><strong>Serviços:</strong> {ag.servicos_nomes.join(', ')}</p>
                    <p><strong>Valor:</strong> R$ {parseFloat(ag.valor_total).toFixed(2)}</p>
                    <p><strong>Status:</strong> <span className={`status ${statusInfo.className}`}>{statusInfo.text}</span></p>
                    
                    {isStaff && (
                        <div className='agendamento-actions'>
                            <button className='btn-remarcar' onClick={() => openEditModal(ag)}>Editar</button>
                            <button className='btn-ver-contato' onClick={() => handleVerContato(ag.id)}>Ver Contato</button>
                            <button className='btn-confirmar' onClick={() => handleAction(ag.id, 'concluir')}>Concluir</button>
                            <button className='btn-cancelar' onClick={() => handleAction(ag.id, 'cancelar_admin')}>Cancelar</button>
                        </div>
                    )}
                </div>
            );
        })
      )}

      <Modal isOpen={modalIsOpen} onRequestClose={closeEditModal} className="modal-content" overlayClassName="modal-overlay">
        <h2>Editar Agendamento</h2>
        {editingAgendamento && <p>Cliente: <strong>{editingAgendamento.cliente_nome}</strong></p>}
        <form onSubmit={handleEditSubmit}>
          <section>
            <h4>Serviços</h4>
            <div className="servicos-checkbox-container">
              {todosOsServicos.map(servico => (
                <div key={servico.id} className="checkbox-item">
                  <input type="checkbox" id={`modal-servico-${servico.id}`} 
                    checked={formState.servicos.some(s => s.id === servico.id)}
                    onChange={e => handleModalServicoChange(e, servico)}
                  />
                  <label htmlFor={`modal-servico-${servico.id}`}>{servico.nome}</label>
                </div>
              ))}
            </div>
          </section>
          <div className="agendamento-resumo">
            <p><strong>Tempo Total:</strong> {totalDuracaoModal} min | <strong>Preço Total:</strong> R$ {totalPrecoModal.toFixed(2)}</p>
          </div>
          <DataSelector valor={formState.data_hora} aoMudar={e => setFormState({...formState, data_hora: e.target.value, novoHorario: ''})} />
          <HorariosLista horarios={horariosDisponiveisModal} horarioSelecionado={formState.novoHorario} onHorarioSelect={horario => setFormState({...formState, novoHorario: horario})} dataSelecionada={formState.data_hora} />
          
          <div className="modal-actions">
            <button type="submit" className="btn-confirmar">Salvar Alterações</button>
            <button type="button" onClick={closeEditModal} className="btn-cancelar">Cancelar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default DashboardPage;