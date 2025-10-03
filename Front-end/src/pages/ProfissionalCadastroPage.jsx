import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function ProfissionalCadastroPage() {
  const { tokenConvite } = useParams(); // Pega o token da URL
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [errors, setErrors] = useState({});

  const handleSubmit = (e) => {
    e.preventDefault();
    if (password !== password2) {
      return setErrors({ password2: ["As senhas não coincidem."] });
    }

    // --- A CORREÇÃO ESTÁ AQUI ---
    const finalizationData = {
      token_convite: tokenConvite,
      email,
      password,
      password2, // <-- Adicionamos o campo que faltava no pacote de dados
    };
    
    fetch(`${import.meta.env.VITE_API_BASE_URL}/profissionais/finalizar-cadastro/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(finalizationData)
    })
    .then(res => {
      if (!res.ok) {
        return res.json().then(err => { throw err; });
      }
      return res.json();
    })
    .then(data => {
      alert(`Cadastro finalizado com sucesso, ${data.user.first_name}!`);
      login(data.token, data.user);
      navigate('/dashboard');
    })
    .catch(err => setErrors(err));
  };

  return (
    <div className="container">
      <h1>Finalize seu Cadastro Profissional</h1>
      <p>Crie sua senha de acesso para começar a usar o painel.</p>
      <form onSubmit={handleSubmit}>
        <section>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Seu melhor e-mail" required />
          {errors.email && <p style={{color: 'red'}}>{errors.email[0]}</p>}
        </section>
        <section>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Crie uma senha" required />
        </section>
        <section>
          <input type="password" value={password2} onChange={e => setPassword2(e.target.value)} placeholder="Confirme a senha" required />
          {errors.password2 && <p style={{color: 'red'}}>{errors.password2[0]}</p>}
        </section>
        {errors.token_convite && <p style={{color: 'red'}}>{errors.token_convite[0]}</p>}
        <button type="submit" className="btn-confirmar" style={{width: 'auto', marginTop: '1rem'}}>Finalizar e Entrar</button>
      </form>
    </div>
  );
}

export default ProfissionalCadastroPage;