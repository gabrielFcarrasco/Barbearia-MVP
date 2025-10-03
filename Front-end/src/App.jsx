import React from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';

import HomePage from './pages/HomePage';
import AgendamentoPage from './pages/AgendamentoPage';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import MeusAgendamentosPage from './pages/MeusAgendamentosPage';
import DashboardPage from './pages/DashboardPage';
import GerenciarServicosPage from './pages/GerenciarServicosPage';
import GerenciarProfissionaisPage from './pages/GerenciarProfissionaisPage';
import ProfissionalCadastroPage from './pages/ProfissionalCadastroPage';
import GerenciarHorariosPage from './pages/GerenciarHorariosPage';
import GerenciarBloqueiosPage from './pages/GerenciarBloqueiosPage';
import FinanceiroPage from './pages/FinanceiroPage';
import GerenciarFidelidadePage from './pages/GerenciarFidelidadePage';

import ProtectedRoute from './components/ProtectedRoute';

import { useAuth } from './context/AuthContext';

function App() {
  const { isAuthenticated, logout, user } = useAuth();
  const isStaff = user?.is_staff === true;

  return (
    <BrowserRouter>
      <div className="container">
        <nav style={{ marginBottom: '2rem', borderBottom: '1px solid #eee', paddingBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {/* Links da Esquerda */}
          <div>
            <Link to="/" style={{ marginRight: '1rem' }}>Início</Link>
            <Link to="/agendar">Agendar</Link>
            {/* Se estiver logado e NÃO for staff (ou seja, é um cliente), mostra "Meus Agendamentos" */}
            {isAuthenticated && !isStaff && (
              <Link to="/meus-agendamentos" style={{ marginLeft: '1rem' }}>Meus Agendamentos</Link>
            )}
            {/* Se for staff, mostra o link principal do Dashboard */}
            {isStaff && (
              <Link to="/dashboard" style={{ marginLeft: '1rem' }}>Dashboard</Link>
            )}
          </div>
          
          {/* Links da Direita */}
          <div>
            {isAuthenticated ? (
              <button onClick={logout} className="horario-btn">Sair</button>
            ) : (
              <>
                <Link to="/login" style={{ marginRight: '1rem' }}>Entrar</Link>
                <Link to="/registrar">Registrar</Link>
              </>
            )}
          </div>
        </nav>

        <Routes>
          {/* ... (todas as suas rotas, como estavam antes, estão perfeitas) ... */}
          <Route path="/" element={<HomePage />} />
          <Route path="/agendar" element={<AgendamentoPage />} />
          <Route path="/login" element={<LoginPage />} /> 
          <Route path="/registrar" element={<RegisterPage />} />
          <Route path="/profissional/cadastro/:tokenConvite" element={<ProfissionalCadastroPage />} />
          <Route path="/meus-agendamentos" element={<ProtectedRoute><MeusAgendamentosPage /></ProtectedRoute>} />
          <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/dashboard/servicos" element={<ProtectedRoute><GerenciarServicosPage /></ProtectedRoute>} />
          <Route path="/dashboard/profissionais" element={<ProtectedRoute><GerenciarProfissionaisPage /></ProtectedRoute>} />
          <Route path="/dashboard/horarios" element={<ProtectedRoute><GerenciarHorariosPage /></ProtectedRoute>} />
          <Route path="/dashboard/bloqueios" element={<ProtectedRoute><GerenciarBloqueiosPage /></ProtectedRoute>} />
          <Route 
            path="/dashboard/financeiro" 
            element={<ProtectedRoute><FinanceiroPage /></ProtectedRoute>} 
          />
          <Route 
            path="/dashboard/fidelidade" 
            element={<ProtectedRoute><GerenciarFidelidadePage /></ProtectedRoute>} 
          />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;