import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import Modal from 'react-modal';

Modal.setAppElement('#root');

function GerenciarBloqueiosPage() {
  const { authToken } = useAuth();
  const [bloqueios, setBloqueios] = useState([]);
  const [profissionais, setProfissionais] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [modalIsOpen, setModalIsOpen] = useState(false);
  const [editingBloqueio, setEditingBloqueio] = useState(null);
  const [formState, setFormState] = useState({
    profissional: '',
    motivo: 'outro',
    inicio: '',
    fim: ''
  });

  const fetchDados = () => {
    setIsLoading(true);
    Promise.all([
      fetch(`${import.meta.env.VITE_API_BASE_URL}/bloqueios/`, { headers: { 'Authorization': `Token ${authToken}` } }),
      fetch(`${import.meta.env.VITE_API_BASE_URL}/profissionais/`, { headers: { 'Authorization': `Token ${authToken}` } })
    ])
    .then(async ([resBloqueios, resProfissionais]) => {
      const dataBloqueios = await resBloqueios.json();
      const dataProfissionais = await resProfissionais.json();
      setBloqueios(dataBloqueios);
      setProfissionais(dataProfissionais);
    })
    .catch(err => console.error("Erro ao buscar dados:", err))
    .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    if (authToken) {
      fetchDados();
    }
  }, [authToken]);

  const handleFormChange = (e) => setFormState({ ...formState, [e.target.name]: e.target.value });

  const openModal = (bloqueio = null) => {
    if (bloqueio) {
      setEditingBloqueio(bloqueio);
      setFormState({
        profissional: bloqueio.profissional || '',
        motivo: bloqueio.motivo,
        inicio: new Date(bloqueio.inicio).toISOString().slice(0, 16),
        fim: new Date(bloqueio.fim).toISOString().slice(0, 16),
      });
    } else {
      setEditingBloqueio(null);
      setFormState({ profissional: '', motivo: 'outro', inicio: '', fim: '' });
    }
    setModalIsOpen(true);
  };

  const closeModal = () => setModalIsOpen(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    const isEditing = !!editingBloqueio;
    const url = isEditing
      ? `${import.meta.env.VITE_API_BASE_URL}/bloqueios/${editingBloqueio.id}/`
      : `${import.meta.env.VITE_API_BASE_URL}/bloqueios/`;
    const method = isEditing ? 'PATCH' : 'POST';
    const body = { ...formState, profissional: formState.profissional || null };

    fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${authToken}` },
      body: JSON.stringify(body)
    })
    .then(res => {
      if (!res.ok) return res.json().then(err => Promise.reject(err));
      alert(`Bloqueio ${isEditing ? 'atualizado' : 'criado'} com sucesso!`);
      closeModal();
      fetchDados();
    })
    .catch(err => {
      const errorMessages = Object.entries(err).map(([key, value]) => `${key}: ${value.join(', ')}`).join('\n');
      alert(`Falha ao salvar bloqueio:\n${errorMessages}`);
    });
  };

  // --- A FUNÇÃO QUE ESTAVA FALTANDO ---
  const handleDelete = (id) => {
    if (!window.confirm("Tem certeza que deseja remover este bloqueio?")) return;

    fetch(`${import.meta.env.VITE_API_BASE_URL}/bloqueios/${id}/`, {
        method: 'DELETE',
        headers: { 'Authorization': `Token ${authToken}` }
    })
    .then(response => {
        if (response.status === 204) { // 204 No Content é a resposta padrão para um DELETE de sucesso
            alert("Bloqueio removido com sucesso!");
            fetchDados(); // Atualiza a lista de bloqueios na tela
        } else {
            alert("Falha ao remover o bloqueio.");
        }
    })
    .catch(error => {
        console.error("Erro ao deletar bloqueio:", error);
        alert("Ocorreu um erro de rede ao tentar remover o bloqueio.");
    });
  };

  if (isLoading) return <p>Carregando...</p>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1>Gerenciar Pausas Programadas</h1>
          <button onClick={() => openModal()} className="btn-confirmar" style={{width: 'auto'}}>+ Adicionar Bloqueio</button>
      </div>
      
      <table className="servicos-table">
        <thead>
          <tr>
            <th>Profissional</th>
            <th>Motivo</th>
            <th>Início</th>
            <th>Fim</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          {bloqueios.map(b => (
            <tr key={b.id}>
              <td>{b.profissional_nome || 'Geral (Toda a Loja)'}</td>
              <td>{b.motivo}</td>
              <td>{new Date(b.inicio).toLocaleString('pt-BR')}</td>
              <td>{new Date(b.fim).toLocaleString('pt-BR')}</td>
              <td>
                <button onClick={() => openModal(b)} className="btn-remarcar">Editar</button>
                <button onClick={() => handleDelete(b.id)} className="btn-cancelar">Remover</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <Modal isOpen={modalIsOpen} onRequestClose={closeModal} className="modal-content" overlayClassName="modal-overlay">
        <h2>{editingBloqueio ? 'Editar Bloqueio' : 'Adicionar Nova Pausa'}</h2>
        <form onSubmit={handleSubmit}>
            <div className="horario-inputs" style={{flexDirection: 'column', gap: '1rem', alignItems: 'stretch'}}>
                <select name="profissional" value={formState.profissional} onChange={handleFormChange}>
                    <option value="">Geral (Toda a Barbearia)</option>
                    {profissionais.map(p => <option key={p.id} value={p.id}>{p.nome_completo}</option>)}
                </select>
                <select name="motivo" value={formState.motivo} onChange={handleFormChange}>
                    <option value="ferias">Férias</option>
                    <option value="feriado">Feriado</option>
                    <option value="evento">Evento/Pausa</option>
                    <option value="outro">Outro</option>
                </select>
                <label>Início: <input name="inicio" type="datetime-local" value={formState.inicio} onChange={handleFormChange} required /></label>
                <label>Fim: <input name="fim" type="datetime-local" value={formState.fim} onChange={handleFormChange} required /></label>
            </div>
            <div className="modal-actions">
                <button type="submit" className="btn-confirmar">Salvar</button>
                <button type="button" onClick={closeModal} className="btn-cancelar">Cancelar</button>
            </div>
        </form>
      </Modal>
    </div>
  );
}

export default GerenciarBloqueiosPage;