import React from 'react';
import DatePicker, { registerLocale } from 'react-datepicker';
import ptBR from 'date-fns/locale/pt-BR';

registerLocale('pt-BR', ptBR);

// O componente agora recebe apenas a data selecionada, a função de mudança e a função de filtro
function DataSelector({ valor, aoMudar, filterDate }) {
  const selectedDate = valor ? new Date(valor.replace(/-/g, '/')) : null;

  return (
    <section>
      <h2>3. Escolha a Data</h2>
      <DatePicker
        locale="pt-BR"
        dateFormat="dd/MM/yyyy"
        selected={selectedDate}
        onChange={aoMudar}
        // A MÁGICA: A propriedade filterDate recebe uma função que decide
        // se cada dia é clicável (retornando true) ou não (retornando false).
        filterDate={filterDate}
        placeholderText="Clique para selecionar uma data"
        className="date-picker-input" // Classe para estilização
      />
    </section>
  );
}

export default DataSelector;