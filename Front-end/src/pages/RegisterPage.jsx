import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function RegisterPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  // Estados para cada campo do formulário
  const [email, setEmail] = useState('');
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [password1, setPassword] = useState('');
  const [password2, setPassword2] = useState('');

  // Estado para guardar mensagens de erro da API
  const [errors, setErrors] = useState({});

  const handleSubmit = (e) => {
    e.preventDefault(); // Impede o recarregamento da página

    if (password1 !== password2) {
      setErrors({ password2: ["As senhas não coincidem."] });
      return;
    }

    const registrationData = {
    username: email, 
      email: email,
      nome: nome,
      telefone: telefone,
      password1: password1,
      password2: password2,
    };

    fetch(`${import.meta.env.VITE_API_BASE_URL}/v1/auth/registration/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registrationData),
    })
    .then(response => {
      if (!response.ok) {
        // Se a resposta não for OK, lemos o corpo do erro
        return response.json().then(err => { throw err });
      }
      return response.json();
    })
    .then(data => {
      console.log("Registro bem-sucedido:", data);
      // O 'data' aqui contém a 'key' (token)
      // A função 'login' do nosso context ainda não está completa, mas vamos chamá-la
      login(data.key, null); // Por enquanto, não temos os dados do usuário
      
      // Redireciona para a página inicial após o sucesso
      navigate('/');
    })
    .catch(error => {
      console.error('Erro no registro:', error);
      setErrors(error); // Guarda os erros de validação do backend
    });
  };

  return (
    <div>
      <h1>Crie sua Conta</h1>
      <form onSubmit={handleSubmit}>
        <section>
          <input type="text" value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome Completo" required />
          {errors.nome && <p style={{color: 'red'}}>{errors.nome[0]}</p>}
        </section>
        <section>
          <input type="tel" value={telefone} onChange={e => setTelefone(e.target.value)} placeholder="Telefone" required />
          {errors.telefone && <p style={{color: 'red'}}>{errors.telefone[0]}</p>}
        </section>
        <section>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="E-mail" required />
          {errors.email && <p style={{color: 'red'}}>{errors.email[0]}</p>}
        </section>
        <section>
          <input type="password" value={password1} onChange={e => setPassword(e.target.value)} placeholder="Senha" required />
          {errors.password && <p style={{color: 'red'}}>{errors.password[0]}</p>}
        </section>
        <section>
          <input type="password" value={password2} onChange={e => setPassword2(e.target.value)} placeholder="Confirme a Senha" required />
          {errors.password2 && <p style={{color: 'red'}}>{errors.password2[0]}</p>}
        </section>
        
        {errors.non_field_errors && <p style={{color: 'red'}}>{errors.non_field_errors[0]}</p>}
        
        <button type="submit" className="btn-confirmar" style={{width: 'auto', marginTop: '1rem'}}>
          Registrar
        </button>
      </form>
    </div>
  );
}

export default RegisterPage;