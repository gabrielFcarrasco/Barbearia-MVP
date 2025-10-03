import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';

const diasDaSemana = ["Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado", "Domingo"];

function GerenciarHorariosPage() {
  const { authToken } = useAuth();
  const [horarios, setHorarios] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (authToken) {
      fetch(`${import.meta.env.VITE_API_BASE_URL}/horarios-funcionamento/`, {
        headers: { 'Authorization': `Token ${authToken}` }
      })
      .then(res => res.json())
      .then(data => {
        setHorarios(data);
        setIsLoading(false);
      });
    }
  }, [authToken]);

  const handleUpdate = (id, field, value) => {
    // Atualiza o estado localmente para feedback instantâneo
    const novosHorarios = horarios.map(h => {
      if (h.id === id) {
        return { ...h, [field]: value };
      }
      return h;
    });
    setHorarios(novosHorarios);
  };

  const handleSave = (horario) => {
    fetch(`${import.meta.env.VITE_API_BASE_URL}/horarios-funcionamento/${horario.id}/`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Token ${authToken}`
      },
      body: JSON.stringify({
        hora_abertura: horario.hora_abertura,
        hora_fechamento: horario.hora_fechamento,
        aberto: horario.aberto
      })
    })
    .then(res => {
      if (!res.ok) throw new Error("Falha ao salvar.");
      alert("Horário salvo com sucesso!");
    })
    .catch(err => alert(err.message));
  };

  if (isLoading) return <p>Carregando horários...</p>;

  return (
    <div>
      <h1>Gerenciar Horários de Funcionamento</h1>
      <div className="horarios-container">
        {horarios.map(h => (
          <div key={h.id} className="horario-dia-card">
            <h3>{diasDaSemana[h.dia_da_semana]}</h3>
            <div className="horario-inputs">
              <label>
                Abertura:
                <input type="time" value={h.hora_abertura} disabled={!h.aberto} onChange={e => handleUpdate(h.id, 'hora_abertura', e.target.value)} />
              </label>
              <label>
                Fechamento:
                <input type="time" value={h.hora_fechamento} disabled={!h.aberto} onChange={e => handleUpdate(h.id, 'hora_fechamento', e.target.value)} />
              </label>
              <label className="checkbox-item">
                <input type="checkbox" checked={h.aberto} onChange={e => handleUpdate(h.id, 'aberto', e.target.checked)} />
                Aberto
              </label>
            </div>
            <button className="btn-confirmar" onClick={() => handleSave(h)}>Salvar Dia</button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default GerenciarHorariosPage;