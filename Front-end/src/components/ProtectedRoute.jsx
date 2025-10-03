import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Navigate, useLocation } from 'react-router-dom';

function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  // Se ainda estivermos verificando a autenticação, mostre uma mensagem de carregando.
  if (isLoading) {
    return <div>Carregando...</div>;
  }

  // Se não estiver autenticado, redirecione para a página de login.
  if (!isAuthenticated) {
    // Guardamos a página que ele tentou acessar para redirecioná-lo de volta após o login.
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Se estiver autenticado, mostre a página solicitada.
  return children;
}

export default ProtectedRoute;