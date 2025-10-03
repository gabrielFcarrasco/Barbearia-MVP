

// O componente recebe suas "instruções" (props) como argumento.
// Usamos { } para desestruturar e pegar as props que nos interessam.
function ServicoSelector({ servicos, valor, aoMudar }) {
  return (
    <section>
      <h2>1. Escolha o Serviço</h2>
      {/* O valor selecionado e a função para lidar com a mudança
        agora vêm de fora, via props.
      */}
      <select onChange={aoMudar} value={valor}>
        <option value="">Selecione um serviço</option>
        {servicos.map(servico => (
          <option key={servico.id} value={servico.id}>
            {servico.nome} (R$ {servico.preco})
          </option>
        ))}
      </select>
    </section>
  );
}

export default ServicoSelector;