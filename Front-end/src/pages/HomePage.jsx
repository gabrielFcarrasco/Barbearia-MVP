import { Link } from 'react-router-dom'; 

function HomePage() {
  return (
    <div>
      <h1>Bem-vindo à Barbearia do Futuro!</h1>
      <p>O melhor lugar para dar um trato no visual com estilo e tecnologia.</p>
      <p>Agende seu horário de forma rápida e fácil.</p>
      <Link to="/agendar" style={{
          display: 'inline-block',
          marginTop: '20px',
          padding: '15px 30px',
          backgroundColor: '#007bff',
          color: 'white',
          textDecoration: 'none',
          borderRadius: '8px',
          fontSize: '1.2em'
        }}>
        Fazer um Agendamento
      </Link>
    </div>
  );
}

export default HomePage;