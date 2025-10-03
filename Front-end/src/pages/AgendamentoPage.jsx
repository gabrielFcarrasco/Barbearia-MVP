import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import DataSelector from '../components/DataSelector';
import HorariosLista from '../components/HorariosLista';

const formatDate = (date) => {
    if (!date) return '';
    // Corrige o fuso horário para garantir que a data enviada seja a correta
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 10);
};

function AgendamentoPage() {
    const { isAuthenticated, user, authToken } = useAuth();
    const [servicos, setServicos] = useState([]);
    const [profissionais, setProfissionais] = useState([]);
    const [bloqueios, setBloqueios] = useState([]);
    const [horariosFuncionamento, setHorariosFuncionamento] = useState([]);
    const [servicosSelecionados, setServicosSelecionados] = useState([]);
    const [profissionalSelecionado, setProfissionalSelecionado] = useState('');
    const [dataSelecionada, setDataSelecionada] = useState('');
    const [horariosDisponiveis, setHorariosDisponiveis] = useState([]);
    const [horarioSelecionado, setHorarioSelecionado] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [nomeCliente, setNomeCliente] = useState('');
    const [telefoneCliente, setTelefoneCliente] = useState('');
    const [cupom, setCupom] = useState('');

    useEffect(() => {
        Promise.all([
            fetch(`${import.meta.env.VITE_API_BASE_URL}/servicos/`),
            fetch(`${import.meta.env.VITE_API_BASE_URL}/profissionais/`),
            fetch(`${import.meta.env.VITE_API_BASE_URL}/bloqueios/`),
            fetch(`${import.meta.env.VITE_API_BASE_URL}/horarios-funcionamento/`),
        ])
        .then(async ([resServicos, resProfissionais, resBloqueios, resHorarios]) => {
            if (!resServicos.ok || !resProfissionais.ok || !resBloqueios.ok || !resHorarios.ok) {
                throw new Error("Falha ao buscar dados iniciais.");
            }
            setServicos(await resServicos.json());
            const dataProfissionais = await resProfissionais.json();
            if (dataProfissionais.length === 1) {
                setProfissionalSelecionado(dataProfissionais[0].id.toString());
            }
            setProfissionais(dataProfissionais);
            setBloqueios(await resBloqueios.json());
            setHorariosFuncionamento(await resHorarios.json());
        })
        .catch(err => console.error("Erro ao buscar dados iniciais:", err));
    }, []);

    useEffect(() => {
        setHorariosDisponiveis([]);
        setHorarioSelecionado(null);
        if (servicosSelecionados.length > 0 && dataSelecionada) {
            let url = `${import.meta.env.VITE_API_BASE_URL}/horarios-disponiveis/?data=${dataSelecionada}`;
            const idsDosServicos = servicosSelecionados.map(s => s.id);
            const servicosQuery = idsDosServicos.map(id => `servico_id=${id}`).join('&');
            url += `&${servicosQuery}`;
            if (profissionalSelecionado) {
                url += `&profissional_id=${profissionalSelecionado}`;
            }
            fetch(url)
                .then(response => response.json())
                .then(data => setHorariosDisponiveis(data))
                .catch(error => console.error('Erro ao buscar horários:', error));
        }
    }, [servicosSelecionados, dataSelecionada, profissionalSelecionado]);

    const handleServicoChange = (e, servico) => {
        if (e.target.checked) {
            setServicosSelecionados([...servicosSelecionados, servico]);
        } else {
            setServicosSelecionados(servicosSelecionados.filter(s => s.id !== servico.id));
        }
    };

    const handleConfirmarAgendamento = () => {
        setIsLoading(true);
        const idsDosServicos = servicosSelecionados.map(s => s.id);
        let dadosAgendamento;
        const headers = { 'Content-Type': 'application/json' };

        if (isAuthenticated) {
            headers['Authorization'] = `Token ${authToken}`;
            dadosAgendamento = { servicos: idsDosServicos, profissional: profissionalSelecionado || null, data_hora: `${dataSelecionada}T${horarioSelecionado}:00`, cupom: cupom };
        } else {
            if (!nomeCliente || !telefoneCliente) {
                alert("Por favor, preencha seu nome e telefone para o agendamento rápido.");
                setIsLoading(false);
                return;
            }
            dadosAgendamento = {
                nome_cliente: nomeCliente,
                telefone_cliente: telefoneCliente,
                servicos: idsDosServicos,
                profissional: profissionalSelecionado || null,
                data_hora: `${dataSelecionada}T${horarioSelecionado}:00`,
                cupom: cupom,
            };
        }

        fetch(`${import.meta.env.VITE_API_BASE_URL}/agendamentos/`, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(dadosAgendamento),
        })
        .then(res => res.ok ? res.json() : res.json().then(err => Promise.reject(err)))
        .then(data => {
            alert('Seu agendamento foi realizado com sucesso!');
            setServicosSelecionados([]);
            setDataSelecionada('');
            setHorariosDisponiveis([]);
            setHorarioSelecionado(null);
            setNomeCliente('');
            setTelefoneCliente('');
            setCupom('');
        })
        .catch(error => {
            const errorMessages = Object.entries(error).map(([key, value]) => `${key}: ${value.join(' ')}`).join('\n');
            alert(`Falha ao agendar:\n${errorMessages}`);
        })
        .finally(() => setIsLoading(false));
    };

    const totalDuracao = servicosSelecionados.reduce((total, servico) => total + servico.duracao_minutos, 0);
    const totalPreco = servicosSelecionados.reduce((total, servico) => total + parseFloat(servico.preco), 0);
    
    // --- O "CÉREBRO" DO CALENDÁRIO QUE ESTAVA FALTANDO ---
    const isDaySelectable = (date) => {
        // Regra 1: Não permitir datas no passado
        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0);
        if (date < hoje) {
            return false;
        }

        // Regra 2: Não permitir dias da semana marcados como "fechado"
        const diaDaSemanaJS = date.getDay();
        const diaDaSemanaDjango = (diaDaSemanaJS === 0) ? 6 : diaDaSemanaJS - 1;
        const regraDoDia = horariosFuncionamento.find(h => h.dia_da_semana === diaDaSemanaDjango);
        if (regraDoDia && !regraDoDia.aberto) {
            return false;
        }
        
        // Regra 3: Não permitir datas específicas bloqueadas (feriados, férias, etc.)
        const dataAtualStr = formatDate(date);
        for (const bloqueio of bloqueios) {
            const inicioBloqueio = bloqueio.inicio.slice(0, 10);
            const fimBloqueio = bloqueio.fim.slice(0, 10);
            if (dataAtualStr >= inicioBloqueio && dataAtualStr <= fimBloqueio) {
                return false;
            }
        }

        return true;
    };

    return (
        <div>
            <h1>Faça seu Agendamento</h1>
            <section>
                <h2>Seus Dados</h2>
                {isAuthenticated ? (
                    <p>Agendando como: <strong>{user?.first_name || user?.email}</strong>.</p>
                ) : (
                    <>
                        <input type="text" placeholder="Seu nome completo" value={nomeCliente} onChange={e => setNomeCliente(e.target.value)} required />
                        <input type="tel" placeholder="Seu telefone (WhatsApp)" value={telefoneCliente} onChange={e => setTelefoneCliente(e.target.value)} required />
                    </>
                )}
            </section>
            <section>
                <h2>1. Escolha os Serviços</h2>
                <div className="servicos-checkbox-container">
                    {servicos.map(servico => (
                        <div key={servico.id} className="checkbox-item">
                            <input type="checkbox" id={`servico-${servico.id}`} checked={servicosSelecionados.some(s => s.id === servico.id)} onChange={e => handleServicoChange(e, servico)} />
                            <label htmlFor={`servico-${servico.id}`}>{servico.nome} ({servico.duracao_minutos} min) - R$ {servico.preco}</label>
                        </div>
                    ))}
                </div>
            </section>
            {servicosSelecionados.length > 0 && (
                <section className="agendamento-resumo">
                    <h3>Resumo</h3>
                    <p><strong>Tempo Total Estimado:</strong> {totalDuracao} minutos</p>
                    <p><strong>Preço Total:</strong> R$ {totalPreco.toFixed(2)}</p>
                </section>
            )}
            {servicosSelecionados.length > 0 && (
                <>
                    <section>
                        <h2>Cupom de Desconto / Fidelidade</h2>
                        <input type="text" placeholder="Insira seu código aqui" value={cupom} onChange={e => setCupom(e.target.value)} />
                    </section>
                    {profissionais.length > 1 && (
                        <section>
                            <h2>2. Escolha o Profissional (Opcional)</h2>
                            <select value={profissionalSelecionado} onChange={e => setProfissionalSelecionado(e.target.value)}>
                                <option value="">Sem Preferência</option>
                                {profissionais.map(p => (<option key={p.id} value={p.id}>{p.nome_completo}</option>))}
                            </select>
                        </section>
                    )}
                    <DataSelector 
                        valor={dataSelecionada} 
                        aoMudar={date => setDataSelecionada(formatDate(date))}
                        filterDate={isDaySelectable} // Usando o novo super filtro
                    />
                    <HorariosLista horarios={horariosDisponiveis} horarioSelecionado={horarioSelecionado} onHorarioSelect={setHorarioSelecionado} dataSelecionada={dataSelecionada}/>
                    {horarioSelecionado && (
                        <div style={{ marginTop: '20px' }}>
                            <button onClick={handleConfirmarAgendamento} disabled={isLoading} className="btn-confirmar">
                                Confirmar Agendamento para as {horarioSelecionado}
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

export default AgendamentoPage;