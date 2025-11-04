// Armazenamento simples de dados no lado do cliente (em memória)
const loja = {
    products: [], // {id, name, qty, price}
    movements: [],
    salesTotal: 0,
    expensesTotal: 0,
    reminders: []
};

// --- Funções Auxiliares (Helpers) ---
// Atalho para document.querySelector
const q = s => document.querySelector(s);
// Atalho para document.querySelectorAll
const qa = s => document.querySelectorAll(s);
// Função para formatar valores monetários em Reais (BRL)
const fmt = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });


// --- Navegação entre Seções (Views) ---
// Adiciona um 'listener' de clique para cada botão no menu de navegação
qa('.navegacao button').forEach(btn => {
    btn.addEventListener('click', () => {
        // Remove a classe 'ativo' de todos os botões
        qa('.navegacao button').forEach(b => b.classList.remove('ativo'));
        // Adiciona a classe 'ativo' apenas ao botão clicado
        btn.classList.add('ativo');
        // Obtém o nome da seção (view) a partir do atributo 'data-view'
        const view = btn.dataset.view;
        // Chama a função para exibir a seção correspondente
        mostrarSecao(view);
    });
});

// Função para mostrar uma seção (view) e esconder as outras
function mostrarSecao(nome) {
    // Esconde todas as seções dentro do <main>
    qa('main section').forEach(sec => sec.style.display = 'none');
    // Encontra a seção que deve ser exibida
    const view = q('#secao-' + nome);
    // Se a seção existir, a exibe como 'block'
    if (view) view.style.display = 'block';
    // Atualiza os indicadores (cards, saldos, etc.)
    atualizarIndicadores();
}

// Exibe a seção 'dashboard' inicial ao carregar a página
mostrarSecao('dashboard');


// --- Ações de Formulários (Cadastro de Produto) ---
const btnSalvarProduto = q('#salvar-produto');
btnSalvarProduto.addEventListener('click', () => {
    // Coleta e limpa os valores dos campos do formulário
    const nome = q('#produto-nome').value.trim();
    const qty = Number(q('#produto-qtd').value);
    const preco = Number(q('#produto-preco').value);

    // Validação simples
    if (!nome || qty < 0) return alert('Preencha nome e quantidade.');

    // Cria um ID único baseado no timestamp
    const id = Date.now();
    // Adiciona o novo produto ao array 'products' da loja
    loja.products.push({ id, name: nome, qty, price: preco });
    // Adiciona um registro no topo (unshift) das movimentações
    loja.movements.unshift({ type: 'cadastro', text: `Cadastrado ${nome} (${qty} un.)`, date: new Date() });

    // Atualiza a lista de produtos na tela
    renderizarProdutos();
    // Limpa o formulário
    q('#form-adicionar').reset();
    // Muda para a seção 'inventario' para mostrar o produto cadastrado
    mostrarSecao('inventario');
});

// --- Renderização (Atualização da UI) ---

// Atualiza a lista de produtos na seção 'Inventário'
function renderizarProdutos() {
    const lista = q('#lista-produtos');
    lista.innerHTML = ''; // Limpa a lista atual

    if (loja.products.length === 0) {
        lista.innerHTML = '<div class="pequeno">Nenhum produto cadastrado.</div>';
    } else {
        // Cria um elemento HTML para cada produto
        loja.products.forEach(p => {
            const div = document.createElement('div'); div.className = 'item';
            div.innerHTML = `<div>
                <div style="font-weight:700">${p.name}</div>
                <div class="pequeno">R$ ${fmt(p.price)} • ${p.qty} un.</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center">
                <button class="botao vazado" onclick="decQtd(${p.id})">-</button>
                <button class="botao" onclick="incQtd(${p.id})">+</button>
            </div>`;
            lista.appendChild(div);
        });
    }
    // Atualiza o <select> de produtos no formulário de vendas
    atualizarSelectProduto();
    // Atualiza os indicadores gerais
    atualizarIndicadores();
}

// Funções de incremento/decremento (expostas globalmente via 'window')
window.incQtd = function (id) {
    const p = loja.products.find(x => x.id === id);
    if (!p) return;
    p.qty++;
    loja.movements.unshift({ type: 'estoque', text: `+1 ${p.name}`, date: new Date() });
    renderizarProdutos();
}
window.decQtd = function (id) {
    const p = loja.products.find(x => x.id === id);
    if (!p) return;
    if (p.qty <= 0) { alert('Quantidade já zero'); return; }
    p.qty--;
    loja.movements.unshift({ type: 'estoque', text: `-1 ${p.name}`, date: new Date() });
    renderizarProdutos();
}

// Atualiza o <select> de produtos no formulário de Vendas
function atualizarSelectProduto() {
    const sel = q('#venda-produto');
    if (!sel) return;
    sel.innerHTML = '';
    if (loja.products.length === 0) {
        sel.innerHTML = '<option value="">-- sem produtos --</option>';
    } else {
        loja.products.forEach(p => {
            const opt = document.createElement('option'); opt.value = p.id; opt.textContent = p.name;
            sel.appendChild(opt);
        });
    }
}

// --- Ações de Formulários (Vendas) ---
q('#salvar-venda').addEventListener('click', () => {
    const pid = Number(q('#venda-produto').value);
    const qty = Number(q('#venda-qtd').value);
    const val = Number(q('#venda-valor').value);
    const prod = loja.products.find(x => x.id === pid);

    if (!prod || qty <= 0) return alert('Selecione produto e quantidade válida.');
    if (prod.qty < qty) return alert('Quantidade em estoque insuficiente.');

    // Abate a quantidade do estoque
    prod.qty -= qty;
    // Calcula o total (usa valor customizado ou o preço padrão do produto)
    const total = qty * (val || prod.price);
    // Adiciona ao total de vendas
    loja.salesTotal += total;
    // Registra movimentação
    loja.movements.unshift({ type: 'venda', text: `Venda: ${prod.name} x${qty} — R$ ${fmt(total)}`, date: new Date() });

    renderizarProdutos(); // Atualiza estoque na lista
    renderizarMovimentacoes(); // Atualiza feed
    atualizarIndicadores(); // Atualiza saldos
    mostrarSecao('financeiro');
});

// --- Ações de Formulários (Despesas) ---
q('#salvar-despesa').addEventListener('click', () => {
    const desc = q('#despesa-desc').value.trim();
    const val = Number(q('#despesa-valor').value);

    if (!desc || val <= 0) return alert('Preencha descrição e valor.');

    // Adiciona ao total de despesas
    loja.expensesTotal += val;
    // Registra movimentação
    loja.movements.unshift({ type: 'despesa', text: `Despesa: ${desc} — R$ ${fmt(val)}`, date: new Date() });

    q('#form-despesa').reset();
    renderizarMovimentacoes();
    atualizarIndicadores();
    mostrarSecao('financeiro');
});

// --- Renderização de Movimentações (Dashboard) ---
function renderizarMovimentacoes() {
    const mv = q('#movimentacoes');
    mv.innerHTML = '';
    if (loja.movements.length === 0) {
        mv.innerHTML = '<div class="pequeno">Sem movimentações ainda, cadastre um produto e registre uma venda.</div>';
        return;
    }
    // Pega apenas as 8 últimas movimentações (slice)
    loja.movements.slice(0, 8).forEach(m => {
        const d = document.createElement('div'); d.className = 'item';
        d.innerHTML = `<div>
            <div style="font-weight:700">${m.text}</div>
            <div class="pequeno">${new Date(m.date).toLocaleString()}</div>
        </div>`;
        mv.appendChild(d);
    });
}

// --- Renderização de Indicadores (Dashboard e Finanças) ---
function atualizarIndicadores() {
    // Dashboard
    q('#contagem-produtos').textContent = loja.products.length;
    const totalEstoque = loja.products.reduce((s, p) => s + Number(p.qty), 0);
    q('#estoque-total').textContent = totalEstoque + ' un.';
    q('#saldo').textContent = 'R$ ' + fmt(loja.salesTotal - loja.expensesTotal);

    // Inventário
    q('#contagem-estoque').textContent = loja.products.length + ' itens';
    const listaProdutos = q('#lista-produtos');
    if (listaProdutos) {
        listaProdutos.setAttribute('aria-busy', loja.products.length === 0 ? 'false' : 'false');
    }

    // Finanças (verifica se os elementos existem antes de tentar atualizá-los)
    const totalEntradas = q('#total-entradas');
    if (totalEntradas) totalEntradas.textContent = 'R$ ' + fmt(loja.salesTotal);

    const totalSaidas = q('#total-saidas');
    if (totalSaidas) totalSaidas.textContent = 'R$ ' + fmt(loja.expensesTotal);

    const saldoCalculado = q('#saldo-calculado');
    if (saldoCalculado) saldoCalculado.textContent = 'R$ ' + fmt(loja.salesTotal - loja.expensesTotal);

    // Sempre atualiza o feed de movimentações
    renderizarMovimentacoes();
}

// --- Atalhos Rápidos (Dashboard e Barra Superior) ---
q('#btn-adicionar').addEventListener('click', () => { mostrarSecao('inventario'); window.scrollTo({ top: 0, behavior: 'smooth' }) });
q('#atalho-adicionar').addEventListener('click', () => { mostrarSecao('inventario'); });
q('#atalho-venda').addEventListener('click', () => { mostrarSecao('financeiro'); });
q('#atalho-despesa').addEventListener('click', () => { mostrarSecao('financeiro'); });

// --- Lembretes (Calendário) ---
q('#salvar-lembrete').addEventListener('click', () => {
    const texto = q('#lembrete-texto').value.trim();
    const data = q('#lembrete-data').value;
    if (!texto || !data) return alert('Preencha texto e data.');
    loja.reminders.push({ text: texto, date: data });
    renderizarLembretes();
    q('#lembrete-texto').value = ''; q('#lembrete-data').value = '';
});

function renderizarLembretes() {
    const box = q('#lista-lembretes'); box.innerHTML = '';
    if (loja.reminders.length === 0) { box.innerHTML = '<div class="pequeno">Sem lembretes</div>'; return; }
    loja.reminders.forEach(r => {
        const d = document.createElement('div'); d.className = 'item';
        d.innerHTML = `<div>
            <div style="font-weight:700">${r.text}</div>
            <div class="pequeno">${new Date(r.date).toLocaleDateString()}</div>
        </div>`;
        box.appendChild(d);
    });
}

// --- Busca (Pesquisa) ---
q('#caixa-busca').addEventListener('input', (e) => {
    const qtxt = e.target.value.trim().toLowerCase();
    const lista = q('#lista-produtos');
    if (!lista) return; // Só executa se estiver na tela de inventário

    Array.from(lista.children).forEach(child => {
        // Pega o texto do nome do produto (primeiro <div> dentro do <div> principal)
        const name = child.querySelector('div > div')?.textContent?.toLowerCase() || '';
        // Esconde ou mostra o item baseado na busca
        child.style.display = name.includes(qtxt) ? '' : 'none';
    });
});

// --- Renderização Inicial e Persistência (localStorage) ---
// Função para salvar o estado atual no localStorage do navegador
const salvarLocalStorage = () => {
    localStorage.setItem('ifverde_demo', JSON.stringify(loja));
    alert('Dados salvos localmente!'); // Feedback para o usuário
};

// Função para carregar dados salvos do localStorage
const carregarLocalStorage = () => {
    try {
        const raw = localStorage.getItem('ifverde_demo');
        if (!raw) return;
        const dadosSalvos = JSON.parse(raw);
        // 'Object.assign' mescla os dados salvos no objeto 'loja'
        Object.assign(loja, dadosSalvos);
        
        // Renderiza tudo com os dados carregados
        renderizarProdutos();
        renderizarLembretes();
        renderizarMovimentacoes();
        atualizarIndicadores();
    } catch (e) {
        console.error("Erro ao carregar dados do localStorage:", e);
    }
};

// Carrega os dados salvos assim que o script é executado
carregarLocalStorage();

// Adiciona o evento de clique ao botão 'Salvar'
q('#btn-sincronizar').addEventListener('click', salvarLocalStorage);

function toggleMenu() {
    document.querySelector('.barra-lateral').classList.toggle('ativo');
}
