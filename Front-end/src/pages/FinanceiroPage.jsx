import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import DatePicker, { registerLocale } from 'react-datepicker';
import ptBR from 'date-fns/locale/pt-BR';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);
registerLocale('pt-BR', ptBR);

const formatDate = (date) => date.toISOString().slice(0, 10);

function FinanceiroPage() {
  const { authToken, user } = useAuth();
  const [relatorio, setRelatorio] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const today = new Date();
  const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const [dataInicio, setDataInicio] = useState(firstDayOfMonth);
  const [dataFim, setDataFim] = useState(today);
  const [profissionais, setProfissionais] = useState([]);
  const [profissionalFiltro, setProfissionalFiltro] = useState('');

  const handleBuscar = () => {
    if (!authToken) return;
    setIsLoading(true);
    setRelatorio(null);
    const inicioFormatado = formatDate(dataInicio);
    const fimFormatado = formatDate(dataFim);

    let url = `${import.meta.env.VITE_API_BASE_URL}/relatorio-financeiro/?data_inicio=${inicioFormatado}&data_fim=${fimFormatado}`;
    if (profissionalFiltro) {
      url += `&profissional_id=${profissionalFiltro}`;
    }

    fetch(url, { headers: { 'Authorization': `Token ${authToken}` } })
      .then(res => {
        if (!res.ok) throw new Error("Falha ao buscar relatório.");
        return res.json();
      })
      .then(data => setRelatorio(data))
      .catch(err => {
        console.error("Erro ao buscar relatório financeiro:", err);
        alert(err.message);
      })
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    if (authToken) {
      // Busca a lista de profissionais apenas se for admin, para preencher o filtro
      if (user?.is_superuser || user?.groups?.includes('Dono')) {
        fetch(`${import.meta.env.VITE_API_BASE_URL}/profissionais/`, { headers: { 'Authorization': `Token ${authToken}` } })
          .then(res => res.json())
          .then(setProfissionais);
      }
      handleBuscar();
    }
  }, [authToken, user]);

  const canManageSystem = user?.is_superuser || user?.groups?.includes('Dono') || user?.groups?.includes('Dev');

  const chartOptionsProfissionais = {
    responsive: true,
    plugins: {
      legend: { position: 'top' },
      title: { display: true, text: 'Faturamento por Profissional' },
    },
  };
  const chartDataProfissionais = {
    labels: relatorio ? relatorio.detalhado_por_profissional.map(item => item.profissional__nome_completo) : [],
    datasets: [{
      label: 'Faturamento (R$)',
      data: relatorio ? relatorio.detalhado_por_profissional.map(item => item.faturamento) : [],
      backgroundColor: 'rgba(54, 162, 235, 0.6)',
    }],
  };

  const chartOptionsServicos = {
    responsive: true,
    plugins: {
      legend: { position: 'top' },
      title: { display: true, text: 'Faturamento por Serviço' },
    },
  };
  const chartDataServicos = {
    labels: relatorio ? relatorio.detalhado_por_servico.map(item => item.servicos__nome) : [],
    datasets: [{
      label: 'Faturamento (R$)',
      data: relatorio ? relatorio.detalhado_por_servico.map(item => item.faturamento) : [],
      backgroundColor: ['rgba(255, 99, 132, 0.6)', 'rgba(75, 192, 192, 0.6)', 'rgba(255, 206, 86, 0.6)', 'rgba(153, 102, 255, 0.6)', 'rgba(255, 159, 64, 0.6)'],
    }],
  };

  return (
    <div>
      <h1>Painel Financeiro</h1>
      
      <div className="filtros-dashboard" style={{ display: 'flex', gap: '1rem', margin: '1rem 0', alignItems: 'center', flexWrap: 'wrap' }}>
        {/* O seletor de profissional agora só aparece se o usuário for um gerente */}
        {canManageSystem && (
          <select value={profissionalFiltro} onChange={e => setProfissionalFiltro(e.target.value)}>
            <option value="">Todos os Profissionais</option>
            {profissionais.map(p => (
              <option key={p.id} value={p.id}>{p.nome_completo}</option>
            ))}
          </select>
        )}
        
        <DatePicker selected={dataInicio} onChange={(date) => setDataInicio(date)} selectsStart startDate={dataInicio} endDate={dataFim} dateFormat="dd/MM/yyyy" locale="pt-BR" className="date-picker-input"/>
        <span>até</span>
        <DatePicker selected={dataFim} onChange={(date) => setDataFim(date)} selectsEnd startDate={dataInicio} endDate={dataFim} minDate={dataInicio} dateFormat="dd/MM/yyyy" locale="pt-BR" className="date-picker-input"/>
        <button onClick={handleBuscar} className="btn-confirmar" disabled={isLoading}>{isLoading ? 'Buscando...' : 'Buscar'}</button>
      </div>

      {isLoading && <p>Carregando relatório...</p>}
      {!isLoading && !relatorio && <p>Não foi possível carregar o relatório ou não há dados para o período.</p>}

      {relatorio && (
        <div>
          <div style={{display: 'flex', gap: '1rem', margin: '2rem 0', flexWrap: 'wrap'}}>
            <div className="agendamento-card" style={{flex: 1}}>
              <h3>Faturamento Total</h3>
              <p style={{fontSize: '2em', fontWeight: 'bold'}}>R$ {parseFloat(relatorio.geral.faturamento_total).toFixed(2)}</p>
            </div>
            <div className="agendamento-card" style={{flex: 1}}>
              <h3>Agendamentos Concluídos</h3>
              <p style={{fontSize: '2em', fontWeight: 'bold'}}>{relatorio.geral.total_agendamentos}</p>
            </div>
          </div>

          {/* A tabela de profissionais só faz sentido para a visão do Dono/Admin */}
          {canManageSystem && relatorio.detalhado_por_profissional.length > 1 && (
            <>
              <h2>Detalhes por Profissional</h2>
              <table className="servicos-table">
                <thead>
                  <tr>
                    <th>Profissional</th>
                    <th>Agendamentos Concluídos</th>
                    <th>Faturamento</th>
                  </tr>
                </thead>
                <tbody>
                  {relatorio.detalhado_por_profissional.map((item, index) => (
                    <tr key={index}>
                      <td>{item.profissional__nome_completo}</td>
                      <td>{item.agendamentos}</td>
                      <td>R$ {parseFloat(item.faturamento).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          
          <div className="charts-container" style={{display: 'flex', gap: '2rem', marginTop: '2rem', flexWrap: 'wrap'}}>
            {/* O gráfico de profissionais só é útil se houver mais de um */}
            {canManageSystem && relatorio.detalhado_por_profissional.length > 1 && (
              <div className="agendamento-card" style={{flex: 1, minWidth: '300px'}}>
                <Bar options={chartOptionsProfissionais} data={chartDataProfissionais} />
              </div>
            )}
            <div className="agendamento-card" style={{flex: 1, minWidth: '300px'}}>
              <Doughnut options={chartOptionsServicos} data={chartDataServicos} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default FinanceiroPage;