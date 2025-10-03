import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    
    fetch(`${import.meta.env.VITE_API_BASE_URL}/v1/auth/login/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    .then(response => {
      if (!response.ok) {
        throw new Error('E-mail ou senha inválidos.');
      }
      return response.json();
    })
    .then(data => {
      // data.key é o token que o backend nos devolve
      login(data.key);
      navigate('/'); // Redireciona para a Home após o login
    })
    .catch(err => {
      setError(err.message);
    });
  };

  return (
    <div>
      <h1>Entrar na sua Conta</h1>
      <form onSubmit={handleSubmit}>
        <section>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="E-mail" required />
        </section>
        <section>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Senha" required />
        </section>
        
        {error && <p style={{color: 'red'}}>{error}</p>}
        
        <button type="submit" className="btn-confirmar" style={{width: 'auto', marginTop: '1rem'}}>
          Entrar
        </button>
      </form>
    </div>
  );
}

export default LoginPage;