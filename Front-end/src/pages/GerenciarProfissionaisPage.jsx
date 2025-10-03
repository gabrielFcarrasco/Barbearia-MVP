import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import Modal from 'react-modal';

Modal.setAppElement('#root');

function GerenciarProfissionaisPage() {
  const { authToken } = useAuth();
  const [profissionais, setProfissionais] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Estados para o Modal de Convite
  const [modalIsOpen, setModalIsOpen] = useState(false);
  const [formState, setFormState] = useState({ nome_completo: '', telefone: '' });
  const [inviteLink, setInviteLink] = useState('');
  
  // Estados para a Gestão de Almoço
  const [modoAlmoco, setModoAlmoco] = useState('geral');
  const [almocoGeral, setAlmocoGeral] = useState({ inicio: '12:00', fim: '13:00' });

  const fetchProfissionais = () => {
    setIsLoading(true);
    fetch(`${import.meta.env.VITE_API_BASE_URL}/profissionais/`, {
      headers: { 'Authorization': `Token ${authToken}` }
    })
    .then(res => res.json())
    .then(data => {
      setProfissionais(data);
      setIsLoading(false);
    })
    .catch(err => {
        console.error("Erro ao buscar profissionais:", err);
        setIsLoading(false);
    });
  };

  useEffect(() => {
    if (authToken) {
      fetchProfissionais();
    }
  }, [authToken]);

  // --- Funções do Modal de Convite ---
  const openModal = () => {
    setFormState({ nome_completo: '', telefone: '' });
    setInviteLink('');
    setModalIsOpen(true);
  };
  const closeModal = () => setModalIsOpen(false);
  const handleFormChange = (e) => setFormState({ ...formState, [e.target.name]: e.target.value });
  const handleCopyInviteLink = (token) => {
    const link = `${window.location.origin}/profissional/cadastro/${token}`;
    navigator.clipboard.writeText(link);
    alert("Link de convite copiado para a área de transferência!");
  };
  const handleSubmitModal = (e) => {
    e.preventDefault();
    fetch(`${import.meta.env.VITE_API_BASE_URL}/profissionais/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${authToken}` },
      body: JSON.stringify(formState)
    })
    .then(res => res.ok ? res.json() : res.json().then(err => Promise.reject(err)))
    .then((novoProfissional) => {
      const link = `${window.location.origin}/profissional/cadastro/${novoProfissional.token_convite}`;
      setInviteLink(link);
      fetchProfissionais();
    })
    .catch(err => {
      const errorMessages = Object.entries(err).map(([key, value]) => `${key}: ${value.join(', ')}`).join('\n');
      alert(`Falha ao adicionar profissional:\n${errorMessages}`);
    });
  };

  // --- Função de Deleção ---
  const handleDelete = (id) => {
    if (!window.confirm("Tem certeza que deseja remover este profissional?")) return;
    fetch(`${import.meta.env.VITE_API_BASE_URL}/profissionais/${id}/`, {
      method: 'DELETE',
      headers: { 'Authorization': `Token ${authToken}` }
    })
    .then(response => {
      if (response.status === 204) {
        alert("Profissional removido com sucesso!");
        fetchProfissionais();
      } else {
        alert("Falha ao remover o profissional.");
      }
    });
  };

  // --- Funções de Gestão de Almoço ---
  const handleAlmocoIndividualChange = (id, campo, valor) => {
    setProfissionais(profissionais.map(p => 
      p.id === id ? { ...p, [campo]: valor } : p
    ));
  };
  
  const handleSaveAlmoco = (profissionalId) => {
    const profissional = profissionais.find(p => p.id === profissionalId);
    if (!profissional) return;

    fetch(`${import.meta.env.VITE_API_BASE_URL}/profissionais/${profissionalId}/`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${authToken}` },
      body: JSON.stringify({
        hora_almoco_inicio: profissional.hora_almoco_inicio,
        hora_almoco_fim: profissional.hora_almoco_fim,
      })
    })
    .then(res => {
      if (!res.ok) throw new Error('Falha ao salvar horário de almoço.');
      alert(`Almoço de ${profissional.nome_completo} salvo!`);
    })
    .catch(err => alert(err.message));
  };

  const handleSaveAlmocoGeral = () => {
    if (!window.confirm("Isso irá sobrescrever o horário de almoço de TODOS os profissionais. Deseja continuar?")) return;
    const promises = profissionais.map(p => 
      fetch(`${import.meta.env.VITE_API_BASE_URL}/profissionais/${p.id}/`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${authToken}` },
        body: JSON.stringify({
          hora_almoco_inicio: almocoGeral.inicio,
          hora_almoco_fim: almocoGeral.fim,
        })
      })
    );
    Promise.all(promises)
      .then(() => {
        alert("Horário de almoço geral salvo para toda a equipe!");
        fetchProfissionais();
      })
      .catch(() => alert("Ocorreu um erro ao salvar o almoço geral."));
  };

  if (isLoading) return <p>Carregando...</p>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1>Gerenciar Equipe</h1>
          <button onClick={openModal} className="btn-confirmar" style={{width: 'auto'}}>+ Convidar Profissional</button>
      </div>

      <div className="agendamento-card" style={{marginTop: '2rem'}}>
        <h2>Horário de Almoço</h2>
        <div style={{display: 'flex', gap: '2rem'}}>
            <div className="checkbox-item">
              <input type="radio" id="almocoGeral" name="modoAlmoco" checked={modoAlmoco === 'geral'} onChange={() => setModoAlmoco('geral')} />
              <label htmlFor="almocoGeral">Geral para toda a equipe</label>
            </div>
            <div className="checkbox-item">
              <input type="radio" id="almocoIndividual" name="modoAlmoco" checked={modoAlmoco === 'individual'} onChange={() => setModoAlmoco('individual')} />
              <label htmlFor="almocoIndividual">Individual por profissional</label>
            </div>
        </div>

        {modoAlmoco === 'geral' && (
          <div className="horario-inputs" style={{marginTop: '1rem'}}>
            <label>Início: <input type="time" value={almocoGeral.inicio} onChange={e => setAlmocoGeral({...almocoGeral, inicio: e.target.value})} /></label>
            <label>Fim: <input type="time" value={almocoGeral.fim} onChange={e => setAlmocoGeral({...almocoGeral, fim: e.target.value})} /></label>
            <button className="btn-confirmar" onClick={handleSaveAlmocoGeral}>Salvar Horário Geral</button>
          </div>
        )}
      </div>

      <table className="servicos-table">
        <thead>
          <tr>
            <th>Nome</th>
            <th>Email</th>
            <th>Telefone</th>
            {modoAlmoco === 'individual' && <>
              <th>Início Almoço</th>
              <th>Fim Almoço</th>
            </>}
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          {profissionais.map(p => (
            <tr key={p.id}>
              <td>{p.nome_completo}</td>
              <td>{p.email || 'Pendente'}</td>
              <td>{p.telefone}</td>
              {modoAlmoco === 'individual' && <>
                <td><input type="time" value={p.hora_almoco_inicio || ''} onChange={e => handleAlmocoIndividualChange(p.id, 'hora_almoco_inicio', e.target.value)} /></td>
                <td><input type="time" value={p.hora_almoco_fim || ''} onChange={e => handleAlmocoIndividualChange(p.id, 'hora_almoco_fim', e.target.value)} /></td>
              </>}
              <td>
                {modoAlmoco === 'individual' && <button onClick={() => handleSaveAlmoco(p.id)} className="btn-confirmar" style={{marginRight: '5px'}}>Salvar</button>}
                {p.status === 'pendente' && (
                  <button onClick={() => handleCopyInviteLink(p.token_convite)} className="btn-copiar">Copiar Convite</button>
                )}
                <button onClick={() => handleDelete(p.id)} className="btn-cancelar">Remover</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <Modal isOpen={modalIsOpen} onRequestClose={closeModal} className="modal-content" overlayClassName="modal-overlay">
        {!inviteLink ? (
          <>
            <h2>Convidar Novo Profissional</h2>
            <form onSubmit={handleSubmitModal}>
              <input name="nome_completo" value={formState.nome_completo} onChange={handleFormChange} placeholder="Nome Completo do Profissional" required />
              <input name="telefone" type="tel" value={formState.telefone} onChange={handleFormChange} placeholder="Telefone" required />
              <div className="modal-actions">
                <button type="submit" className="btn-confirmar">Enviar Convite</button>
                <button type="button" onClick={closeModal} className="btn-cancelar">Cancelar</button>
              </div>
            </form>
          </>
        ) : (
          <>
            <h2>Convite Criado com Sucesso!</h2>
            <p>Envie o link abaixo para o novo profissional:</p>
            <input type="text" readOnly value={inviteLink} style={{ backgroundColor: '#eee' }} />
            <div className="modal-actions">
              <button onClick={() => handleCopyInviteLink(inviteLink.split('/').pop())} className="btn-confirmar">Copiar Link</button>
              <button onClick={closeModal} className="btn-cancelar">Fechar</button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}

export default GerenciarProfissionaisPage;