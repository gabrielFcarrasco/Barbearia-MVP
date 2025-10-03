import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import Modal from 'react-modal';

function GerenciarServicosPage() {
  const { authToken } = useAuth();
  const [servicos, setServicos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Estados para o Modal de Edição/Criação
  const [modalIsOpen, setModalIsOpen] = useState(false);
  const [editingService, setEditingService] = useState(null); // Se for null, é criação. Se tiver um objeto, é edição.
  const [formState, setFormState] = useState({ nome: '', descricao: '', duracao_minutos: 30, preco: '' });

  // Função para buscar os serviços da API
  const fetchServicos = () => {
    setIsLoading(true);
    fetch(`${import.meta.env.VITE_API_BASE_URL}/servicos/`, {
      headers: { 'Authorization': `Token ${authToken}` }
    })
    .then(res => res.json())
    .then(data => {
      setServicos(data);
      setIsLoading(false);
    });
  };

  // Busca os serviços quando a página carrega
  useEffect(() => {
    fetchServicos();
  }, []);

  // Funções para controlar o Modal
  const openModal = (servico = null) => {
    if (servico) {
      // Se estamos editando, preenchemos o formulário com os dados do serviço
      setEditingService(servico);
      setFormState(servico);
    } else {
      // Se estamos criando, limpamos o formulário
      setEditingService(null);
      setFormState({ nome: '', descricao: '', duracao_minutos: 30, preco: '' });
    }
    setModalIsOpen(true);
  };

  const closeModal = () => {
    setModalIsOpen(false);
  };

  const handleFormChange = (e) => {
    setFormState({ ...formState, [e.target.name]: e.target.value });
  };

  // Função para Deletar um serviço
  const handleDelete = (id) => {
    if (!window.confirm("Tem certeza que deseja excluir este serviço?")) return;

    fetch(`${import.meta.env.VITE_API_BASE_URL}/servicos/${id}/`, {
      method: 'DELETE',
      headers: { 'Authorization': `Token ${authToken}` }
    })
    .then(response => {
      if (response.status === 204) {
        alert("Serviço excluído com sucesso!");
        fetchServicos(); // Atualiza a lista
      } else {
        alert("Falha ao excluir o serviço.");
      }
    });
  };

  // Função para Salvar (Criar ou Editar)
  const handleSubmitModal = (e) => {
    e.preventDefault();
    const isEditing = !!editingService;
    const url = isEditing 
      ? `${import.meta.env.VITE_API_BASE_URL}/servicos/${editingService.id}/`
      : `${import.meta.env.VITE_API_BASE_URL}/servicos/`;
    
    const method = isEditing ? 'PATCH' : 'POST';

    fetch(url, {
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Token ${authToken}`
      },
      body: JSON.stringify(formState)
    })
    .then(res => {
      if (!res.ok) return Promise.reject('Falha ao salvar o serviço.');
      return res.json();
    })
    .then(() => {
      alert(`Serviço ${isEditing ? 'atualizado' : 'criado'} com sucesso!`);
      closeModal();
      fetchServicos(); // Atualiza a lista
    })
    .catch(err => alert(err));
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>Gerenciar Serviços</h1>
        <button onClick={() => openModal()} className="btn-confirmar" style={{width: 'auto'}}>+ Adicionar Serviço</button>
      </div>

      {isLoading ? <p>Carregando...</p> : (
        <table className="servicos-table">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Preço</th>
              <th>Duração (min)</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {servicos.map(servico => (
              <tr key={servico.id}>
                <td>{servico.nome}</td>
                <td>R$ {servico.preco}</td>
                <td>{servico.duracao_minutos}</td>
                <td>
                  <button onClick={() => openModal(servico)} className="btn-remarcar">Editar</button>
                  <button onClick={() => handleDelete(servico.id)} className="btn-cancelar">Excluir</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Modal para Adicionar/Editar Serviço */}
      <Modal isOpen={modalIsOpen} onRequestClose={closeModal} className="modal-content" overlayClassName="modal-overlay">
        <h2>{editingService ? 'Editar Serviço' : 'Adicionar Novo Serviço'}</h2>
        <form onSubmit={handleSubmitModal}>
          <input name="nome" value={formState.nome} onChange={handleFormChange} placeholder="Nome do Serviço" required />
          <textarea name="descricao" value={formState.descricao} onChange={handleFormChange} placeholder="Descrição (opcional)"></textarea>
          <input name="preco" type="number" step="0.01" value={formState.preco} onChange={handleFormChange} placeholder="Preço (ex: 50.00)" required />
          <input name="duracao_minutos" type="number" value={formState.duracao_minutos} onChange={handleFormChange} placeholder="Duração em minutos" required />
          <div className="modal-actions">
            <button type="submit" className="btn-confirmar">Salvar</button>
            <button type="button" onClick={closeModal} className="btn-cancelar">Cancelar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default GerenciarServicosPage;