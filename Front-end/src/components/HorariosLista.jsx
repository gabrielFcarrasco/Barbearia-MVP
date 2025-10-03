function HorariosLista({ horarios, horarioSelecionado, onHorarioSelect, dataSelecionada }) {
  return (
    <section>
      <h2>3. Horários Disponíveis</h2>
      {horarios.length > 0 ? (
        <div className="horarios-container">
          {horarios.map(horario => (
            <button 
              key={horario}
              onClick={() => onHorarioSelect(horario)}
              className={`horario-btn ${horario === horarioSelecionado ? 'selecionado' : ''}`}
            >
              {horario}
            </button>
          ))}
        </div>
      ) : (
        // 2. LÓGICA ATUALIZADA AQUI
        // Se uma data FOI selecionada, mas a lista de horários está vazia...
        dataSelecionada ? (
          <p>Não há horários disponíveis para a data selecionada.</p>
        ) : (
        // Se nenhuma data foi selecionada ainda...
          <p>Selecione um serviço e uma data para ver os horários.</p>
        )
      )}
    </section>
  );
}

export default HorariosLista;