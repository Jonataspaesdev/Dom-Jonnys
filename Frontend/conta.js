const API_PROFISSIONAIS = 'http://localhost:8080/api/profissionais';
let mapaNomesProfissionais = new Map();

async function carregarMapaProfissionais() {
    try {
        const resp = await fetch(`${API_PROFISSIONAIS}?apenasAtivos=false`);
        if (!resp.ok) return;
        const lista = await resp.json();
        if (Array.isArray(lista)) {
            mapaNomesProfissionais = new Map(
                lista.map((p) => [Number(p.id), p.nome])
            );
        }
    } catch (err) {
        console.error('Erro ao carregar profissionais na conta:', err);
    }
}

function obterNomeProfissionalCliente(ag) {
    if (ag.profissionalNome) return ag.profissionalNome;
    if (ag.profissionalId != null) {
        const nome = mapaNomesProfissionais.get(Number(ag.profissionalId));
        if (nome) return nome;
    }
    return '—';
}