import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import Modal from 'react-modal';
import styles from './MeusAgendamentosPage.module.css'; 
import DataSelector from '../components/DataSelector';
import HorariosLista from '../components/HorariosLista';

Modal.setAppElement('#root');

const formatDate = (date) => {
    if (!date) return '';
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 10);
};

const statusMap = {
  agendado: { text: 'Agendado', className: styles.statusAgendado },
  confirmado: { text: 'Confirmado', className: styles.statusConcluido },
  concluido: { text: 'Concluído', className: styles.statusConcluido },
  cancelado: { text: 'Cancelado', className: styles.statusCancelado },
  cancelado_pelo_cliente: { text: 'Cancelado por Você', className: styles.statusCancelado }
};

function MeusAgendamentosPage() {
  const { authToken } = useAuth();
  const [agendamentos, setAgendamentos] = useState([]);
  const [progressos, setProgressos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('futuros');
  const [todosOsServicos, setTodosOsServicos] = useState([]);

  // Estados para o Modal de Remarcação
  const [modalIsOpen, setModalIsOpen] = useState(false);
  const [agendamentoParaRemarcar, setAgendamentoParaRemarcar] = useState(null);
  const [horariosDisponiveis, setHorariosDisponiveis] = useState([]);
  const [formStateModal, setFormStateModal] = useState({ servicos: [], data_hora: '', novoHorario: '' });

  useEffect(() => {
    if (authToken) {
      setIsLoading(true);
      Promise.all([
        fetch(`${import.meta.env.VITE_API_BASE_URL}/agendamentos/`, { headers: { 'Authorization': `Token ${authToken}` } }),
        fetch(`${import.meta.env.VITE_API_BASE_URL}/meu-progresso-fidelidade/`, { headers: { 'Authorization': `Token ${authToken}` } }),
        fetch(`${import.meta.env.VITE_API_BASE_URL}/servicos/`)
      ])
      .then(async ([resAgendamentos, resProgressos, resServicos]) => {
        if (!resAgendamentos.ok || !resProgressos.ok || !resServicos.ok) throw new Error('Falha ao buscar dados da página.');
        setAgendamentos(await resAgendamentos.json());
        setProgressos(await resProgressos.json());
        setTodosOsServicos(await resServicos.json());
      })
      .catch(err => setError(err.toString()))
      .finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (formStateModal.data_hora && agendamentoParaRemarcar && formStateModal.servicos.length > 0) {
      const idsDosServicos = formStateModal.servicos.map(s => s.id);
      const servicosQuery = idsDosServicos.map(id => `servico_id=${id}`).join('&');
      const url = `${import.meta.env.VITE_API_BASE_URL}/horarios-disponiveis/?data=${formStateModal.data_hora}&${servicosQuery}&profissional_id=${agendamentoParaRemarcar.profissional}`;
      fetch(url).then(res => res.json()).then(setHorariosDisponiveis);
    } else {
      setHorariosDisponiveis([]);
    }
  }, [formStateModal.data_hora, formStateModal.servicos, agendamentoParaRemarcar]);

  const agendamentosFiltrados = useMemo(() => {
    if (filtroStatus === 'futuros') {
      return agendamentos.filter(ag => ag.status_key === 'agendado' || ag.status_key === 'confirmado');
    }
    if (filtroStatus === 'concluidos') {
      return agendamentos.filter(ag => ag.status_key === 'concluido');
    }
    if (filtroStatus === 'cancelados') {
      return agendamentos.filter(ag => ag.status_key === 'cancelado' || ag.status_key === 'cancelado_pelo_cliente');
    }
    return agendamentos;
  }, [agendamentos, filtroStatus]);

  const handleCancel = (id) => {
    if (!window.confirm("Você tem certeza que deseja cancelar este agendamento?")) return;
    fetch(`${import.meta.env.VITE_API_BASE_URL}/agendamentos/${id}/cancel/`, {
      method: 'POST',
      headers: { 'Authorization': `Token ${authToken}` },
    })
    .then(res => res.ok ? res.json() : res.json().then(err => Promise.reject(err.error || 'Falha ao cancelar.')))
    .then(updatedAgendamento => {
      setAgendamentos(agendamentos.map(ag => ag.id === id ? updatedAgendamento : ag));
      alert("Agendamento cancelado com sucesso!");
    })
    .catch(err => alert(err));
  };

  const abrirModalRemarcar = (agendamento) => {
    const servicosAtuais = todosOsServicos.filter(s => agendamento.servicos.includes(s.id));
    setAgendamentoParaRemarcar(agendamento);
    setFormStateModal({
      servicos: servicosAtuais,
      data_hora: agendamento.data_hora.slice(0, 10),
      novoHorario: agendamento.data_hora.slice(11, 16),
    });
    setModalIsOpen(true);
  };

  const fecharModal = () => {
    setModalIsOpen(false);
    setAgendamentoParaRemarcar(null);
    setFormStateModal({ servicos: [], data_hora: '', novoHorario: '' });
    setHorariosDisponiveis([]);
  };

  const handleModalServicoChange = (e, servico) => {
    let servicosAtuais = formStateModal.servicos;
    if (e.target.checked) {
      servicosAtuais = [...servicosAtuais, servico];
    } else {
      servicosAtuais = servicosAtuais.filter(s => s.id !== servico.id);
    }
    setFormStateModal({...formStateModal, servicos: servicosAtuais, novoHorario: ''});
  };

  const handleConfirmarRemarcacao = (e) => {
    e.preventDefault();
    if (!formStateModal.novoHorario) {
      alert("Por favor, selecione um novo horário.");
      return;
    }
    const idsDosServicos = formStateModal.servicos.map(s => s.id);
    const nova_data_hora = `${formStateModal.data_hora}T${formStateModal.novoHorario}:00`;
    fetch(`${import.meta.env.VITE_API_BASE_URL}/agendamentos/${agendamentoParaRemarcar.id}/`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${authToken}` },
      body: JSON.stringify({ data_hora: nova_data_hora, servicos: idsDosServicos })
    })
    .then(res => res.ok ? res.json() : Promise.reject('Falha ao remarcar.'))
    .then(updatedAgendamento => {
      setAgendamentos(agendamentos.map(ag => ag.id === agendamentoParaRemarcar.id ? updatedAgendamento : ag));
      alert("Agendamento remarcado com sucesso!");
      fecharModal();
    })
    .catch(err => alert(err));
  };
  
  const handleCopyCoupon = (couponCode) => {
    if (!couponCode) return;
    navigator.clipboard.writeText(couponCode);
    alert('Código do cupom copiado para a área de transferência!');
  };

  const totalDuracaoModal = formStateModal.servicos.reduce((total, servico) => total + servico.duracao_minutos, 0);
  const totalPrecoModal = formStateModal.servicos.reduce((total, servico) => total + parseFloat(servico.preco), 0);

  if (isLoading) return <div>Carregando seus agendamentos...</div>;
  if (error) return <div>Erro: {error}</div>;

  return (
    <div>
      <h1>Meus Agendamentos</h1>
      <div className={styles.fidelidadeContainer}>
        {progressos.map(progresso => {
          const atingiuMeta = progresso.pontos_atuais >= progresso.programa.pontos_necessarios;
          return (
            <div key={progresso.id} className={styles.progressoCard}>
              <div className={styles.progressoHeader}>
                <h4>{progresso.programa.nome}</h4>
                {atingiuMeta && progresso.cupom_recompensa && (
                  <button onClick={() => handleCopyCoupon(progresso.cupom_recompensa)} className={styles.btnCopiar}>
                    Copiar Cupom
                  </button>
                )}
              </div>
              {atingiuMeta && progresso.cupom_recompensa ? (
                <p className={styles.recompensaAviso}>🎉 Parabéns! Você tem uma recompensa disponível.</p>
              ) : (
                <p>Seu Progresso: {progresso.pontos_atuais} / {progresso.programa.pontos_necessarios}</p>
              )}
              <div className={styles.progressBarContainer}>
                <div 
                  className={styles.progressBar}
                  style={{ width: `${(progresso.pontos_atuais / progresso.programa.pontos_necessarios) * 100}%` }}
                ></div>
              </div>
            </div>
          );
        })}
      </div>
      <div className={styles.filterContainer}>
        <button onClick={() => setFiltroStatus('futuros')} className={filtroStatus === 'futuros' ? styles.activeFilter : ''}>Próximos</button>
        <button onClick={() => setFiltroStatus('concluidos')} className={filtroStatus === 'concluidos' ? styles.activeFilter : ''}>Concluídos</button>
        <button onClick={() => setFiltroStatus('cancelados')} className={filtroStatus === 'cancelados' ? styles.activeFilter : ''}>Cancelados</button>
      </div>
      {agendamentosFiltrados.length === 0 ? (
        <p>Você não tem agendamentos nesta categoria. Que tal <Link to="/agendar">fazer um agora</Link>?</p>
      ) : (
        agendamentosFiltrados.map(ag => {
          const statusInfo = statusMap[ag.status_key] || { text: ag.status, className: '' };
          return (
            <div key={ag.id} className={styles.agendamentoCard}>
              <p><strong>Serviços:</strong> {ag.servicos_nomes.join(', ')}</p>
              <p><strong>Data:</strong> {new Date(ag.data_hora).toLocaleDateString('pt-BR', { timeZone: 'UTC' })} às {new Date(ag.data_hora).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit', timeZone: 'UTC'})}</p>
              <p><strong>Status:</strong> <span className={`${styles.status} ${statusInfo.className}`}>{statusInfo.text}</span></p>
              {ag.status_key === 'agendado' && new Date(ag.data_hora) > new Date() && (
                <div className={styles.agendamentoActions}>
                  <button onClick={() => abrirModalRemarcar(ag)} className={styles.btnRemarcar}>Remarcar</button>
                  <button onClick={() => handleCancel(ag.id)} className={styles.btnCancelar}>Cancelar</button>
                </div>
              )}
            </div>
          );
        })
      )}
      <Modal isOpen={modalIsOpen} onRequestClose={fecharModal} className="modal-content" overlayClassName="modal-overlay">
        <h2>Remarcar Agendamento</h2>
        {agendamentoParaRemarcar && <p>Serviços Atuais: <strong>{agendamentoParaRemarcar.servicos_nomes.join(', ')}</strong></p>}
        <form onSubmit={handleConfirmarRemarcacao}>
          <section>
            <h4>Alterar Serviços</h4>
            <div className="servicos-checkbox-container">
              {todosOsServicos.map(servico => (
                <div key={servico.id} className="checkbox-item">
                  <input type="checkbox" id={`modal-servico-${servico.id}`} checked={formStateModal.servicos.some(s => s.id === servico.id)} onChange={e => handleModalServicoChange(e, servico)} />
                  <label htmlFor={`modal-servico-${servico.id}`}>{servico.nome}</label>
                </div>
              ))}
            </div>
          </section>
          <div className="agendamento-resumo">
            <p><strong>Novo Tempo:</strong> {totalDuracaoModal} min | <strong>Novo Preço:</strong> R$ {totalPrecoModal.toFixed(2)}</p>
          </div>
          <DataSelector valor={formStateModal.data_hora} aoMudar={date => setFormStateModal({...formStateModal, data_hora: formatDate(date), novoHorario: ''})} />
          <HorariosLista horarios={horariosDisponiveis} horarioSelecionado={formStateModal.novoHorario} onHorarioSelect={horario => setFormStateModal({...formStateModal, novoHorario: horario})} dataSelecionada={formStateModal.data_hora} />
          <div className="modal-actions">
            <button type="submit" className="btn-confirmar">Salvar Alterações</button>
            <button type="button" onClick={fecharModal} className="btn-cancelar">Cancelar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default MeusAgendamentosPage;