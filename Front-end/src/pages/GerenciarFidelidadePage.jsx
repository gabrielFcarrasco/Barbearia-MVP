import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import Modal from 'react-modal';

Modal.setAppElement('#root');

const formInicial = {
  nome: '',
  descricao: '',
  pontos_necessarios: 10,
  servicos_participantes: [],
  tipo_recompensa: 'servico_gratis',
  recompensa_servico_gratis: null,
  recompensa_valor: ''
};

function GerenciarFidelidadePage() {
  const { authToken } = useAuth();
  const [programas, setProgramas] = useState([]);
  const [servicos, setServicos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [modalIsOpen, setModalIsOpen] = useState(false);
  const [editingPrograma, setEditingPrograma] = useState(null);
  const [formState, setFormState] = useState(formInicial);

  const fetchDados = () => {
    setIsLoading(true);
    Promise.all([
      fetch(`${import.meta.env.VITE_API_BASE_URL}/programas-fidelidade/`, { headers: { 'Authorization': `Token ${authToken}` } }),
      fetch(`${import.meta.env.VITE_API_BASE_URL}/servicos/`, { headers: { 'Authorization': `Token ${authToken}` } })
    ])
    .then(async ([resProgramas, resServicos]) => {
      if (!resProgramas.ok || !resServicos.ok) throw new Error("Falha ao buscar dados.");
      setProgramas(await resProgramas.json());
      setServicos(await resServicos.json());
    })
    .catch(err => {
      console.error("Erro ao buscar dados:", err)
      alert(err.message);
    })
    .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    if (authToken) fetchDados();
  }, [authToken]);

  const openModal = (programa = null) => {
    if (programa) {
      setEditingPrograma(programa);
      setFormState({
        ...formInicial,
        ...programa,
        recompensa_servico_gratis: programa.recompensa_servico_gratis || null
      });
    } else {
      setEditingPrograma(null);
      setFormState(formInicial);
    }
    setModalIsOpen(true);
  };

  const closeModal = () => setModalIsOpen(false);
  
  const handleFormChange = (e) => setFormState({ ...formState, [e.target.name]: e.target.value });

  const handleServicoChange = (e) => {
    const servicoId = parseInt(e.target.value);
    let servicosAtuais = formState.servicos_participantes;
    if (e.target.checked) {
      servicosAtuais = [...servicosAtuais, servicoId];
    } else {
      servicosAtuais = servicosAtuais.filter(id => id !== servicoId);
    }
    setFormState({ ...formState, servicos_participantes: servicosAtuais });
  };
  
  const handleSubmit = (e) => {
    e.preventDefault();
    const isEditing = !!editingPrograma;
    const url = isEditing
      ? `${import.meta.env.VITE_API_BASE_URL}/programas-fidelidade/${editingPrograma.id}/`
      : `${import.meta.env.VITE_API_BASE_URL}/programas-fidelidade/`;
    const method = isEditing ? 'PATCH' : 'POST';

    fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${authToken}` },
      body: JSON.stringify(formState)
    })
    .then(res => res.ok ? res.json() : res.json().then(err => Promise.reject(err)))
    .then(() => {
      alert(`Programa de fidelidade ${isEditing ? 'atualizado' : 'criado'} com sucesso!`);
      closeModal();
      fetchDados();
    })
    .catch(err => alert(`Falha ao salvar: ${JSON.stringify(err)}`));
  };

  const handleToggleStatus = (programa) => {
    let novoStatus;
    if (programa.status === 'ativo') novoStatus = 'suspenso';
    else if (programa.status === 'suspenso') novoStatus = 'arquivado';
    else novoStatus = 'ativo'; // De arquivado ou qualquer outro estado, volta para ativo

    if (!window.confirm(`Tem certeza que deseja mudar o status deste programa para '${novoStatus}'?`)) return;

    fetch(`${import.meta.env.VITE_API_BASE_URL}/programas-fidelidade/${programa.id}/`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${authToken}` },
      body: JSON.stringify({ status: novoStatus })
    })
    .then(res => {
      if (!res.ok) return Promise.reject('Falha ao alterar status.');
      alert("Status alterado com sucesso!");
      fetchDados();
    })
    .catch(err => alert(err));
  };


  if (isLoading) return <p>Carregando...</p>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>Gerenciar Programas de Fidelidade</h1>
        <button onClick={() => openModal()} className="btn-confirmar" style={{width: 'auto'}}>+ Novo Programa</button>
      </div>
      
      <table className="servicos-table">
        <thead>
          <tr><th>Nome</th><th>Status</th><th>Pontos</th><th>Recompensa</th><th>Ações</th></tr>
        </thead>
        <tbody>
          {programas.map(p => (
            <tr key={p.id}>
              <td>{p.nome}</td>
              <td>{p.status}</td>
              <td>{p.pontos_necessarios}</td>
              <td>{p.tipo_recompensa.replace('_', ' ')}</td>
              <td>
                <button onClick={() => openModal(p)} className="btn-remarcar">Editar</button>
                <button onClick={() => handleToggleStatus(p)} className="btn-cancelar" style={{marginLeft: '5px'}}>
                  Alterar Status
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <Modal isOpen={modalIsOpen} onRequestClose={closeModal} className="modal-content" overlayClassName="modal-overlay">
        <h2>{editingPrograma ? 'Editar Programa' : 'Novo Programa de Fidelidade'}</h2>
        <form onSubmit={handleSubmit} style={{display: 'flex', flexDirection: 'column', gap: '1rem'}}>
          <input name="nome" value={formState.nome} onChange={handleFormChange} placeholder="Nome do Programa (ex: Fidelidade Corte 2025)" required />
          <textarea name="descricao" value={formState.descricao} onChange={handleFormChange} placeholder="Descrição (opcional)"></textarea>
          <input name="pontos_necessarios" type="number" value={formState.pontos_necessarios} onChange={handleFormChange} placeholder="Pontos necessários (ex: 10)" required />

          <div>
            <h4>Serviços que acumulam pontos:</h4>
            <div className="servicos-checkbox-container" style={{maxHeight: '150px', overflowY: 'auto', border: '1px solid #ccc', padding: '10px'}}>
              {servicos.map(servico => (
                <div key={servico.id} className="checkbox-item">
                  <input type="checkbox" id={`servico-fidelidade-${servico.id}`} value={servico.id}
                    checked={formState.servicos_participantes.includes(servico.id)}
                    onChange={handleServicoChange}
                  />
                  <label htmlFor={`servico-fidelidade-${servico.id}`}>{servico.nome}</label>
                </div>
              ))}
            </div>
          </div>

          <select name="tipo_recompensa" value={formState.tipo_recompensa} onChange={handleFormChange}>
            <option value="servico_gratis">Serviço Grátis</option>
            <option value="desconto_pct">Desconto em Porcentagem</option>
            <option value="desconto_valor">Desconto em Valor Fixo</option>
          </select>

          {formState.tipo_recompensa === 'servico_gratis' && (
            <select name="recompensa_servico_gratis" value={formState.recompensa_servico_gratis || ''} onChange={handleFormChange}>
              <option value="">Selecione o serviço de recompensa</option>
              {servicos.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          )}
          {formState.tipo_recompensa !== 'servico_gratis' && (
            <input name="recompensa_valor" type="number" step="0.01" value={formState.recompensa_valor || ''} onChange={handleFormChange}
              placeholder={formState.tipo_recompensa === 'desconto_pct' ? 'Porcentagem (ex: 20)' : 'Valor em R$ (ex: 10.00)'}
            />
          )}

          <div className="modal-actions">
            <button type="submit" className="btn-confirmar">Salvar</button>
            <button type="button" onClick={closeModal} className="btn-cancelar">Cancelar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default GerenciarFidelidadePage;