import React, { createContext, useState, useContext, useEffect } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [authToken, setAuthToken] = useState(localStorage.getItem('authToken'));
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true); // Para sabermos quando a verificação inicial está acontecendo

  useEffect(() => {
    // Este efeito roda uma vez quando a aplicação carrega
    if (authToken) {
      // Se encontramos um token, vamos verificar se ele é válido e buscar os dados do usuário
      fetch(`${import.meta.env.VITE_API_BASE_URL}/v1/auth/user/`, {
        headers: { 'Authorization': `Token ${authToken}` }
      })
      .then(response => {
        if (!response.ok) { throw new Error('Falha na autenticação'); }
        return response.json();
      })
      .then(userData => {
        setUser(userData); // Guardamos os dados do usuário
        setIsLoading(false);
      setUser(userData);
      })
      .catch(() => {
        // Se o token for inválido, limpamos tudo
        localStorage.removeItem('authToken');
        setAuthToken(null);
        setIsLoading(false);
      });
    } else {
      setIsLoading(false); // Não há token, terminamos a verificação
    }
  }, []); // O array vazio garante que isso rode só uma vez

  const login = (token, userData) => {
    localStorage.setItem('authToken', token);
    setAuthToken(token);
    // Se recebemos os dados do usuário, já os guardamos
    if (userData) {
      setUser(userData);
    } else {
      // Senão, buscamos (comportamento do login normal)
      fetch(`${import.meta.env.VITE_API_BASE_URL}/v1/auth/user/`, {
        headers: { 'Authorization': `Token ${token}` }
      })
      .then(res => res.json()).then(setUser);
    }
  };

  const logout = () => {
    localStorage.removeItem('authToken');
    setAuthToken(null);
    setUser(null);
  };

  const value = {
    authToken,
    user,
    isAuthenticated: !!authToken,
    isLoading,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}