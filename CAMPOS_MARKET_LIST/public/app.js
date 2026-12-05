import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const config = window.APP_CONFIG || {};
const authView = document.querySelector("#auth-view");
const appView = document.querySelector("#app-view");
const authForm = document.querySelector("#auth-form");
const authMessage = document.querySelector("#auth-message");
const authSwitch = document.querySelector("#auth-switch");
const authSubmit = document.querySelector("#auth-submit");
const listMessage = document.querySelector("#list-message");
const productForm = document.querySelector("#product-form");
const productList = document.querySelector("#product-list");
const emptyState = document.querySelector("#empty-state");
const clearPickedButton = document.querySelector("#clear-picked");
const productQuantity = document.querySelector("#product-quantity");
const productUnit = document.querySelector("#product-unit");
const productPriceLabel = document.querySelector("#product-price-label");
const editDialog = document.querySelector("#edit-dialog");
const editForm = document.querySelector("#edit-form");
const editMessage = document.querySelector("#edit-message");
const editQuantity = document.querySelector("#edit-quantity");
const editUnit = document.querySelector("#edit-unit");
const editPriceLabel = document.querySelector("#edit-price-label");
let supabase;
let currentUser;
let products = [];
let isSignUp = false;
let pending = false;
let editingProductId = null;

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const quantityFormatter = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });

function showMessage(element, message, success = false) {
  element.textContent = message;
  element.classList.toggle("success", success);
}

function setPending(value) {
  pending = value;
  document.querySelector("#add-product").disabled = value;
  authSubmit.disabled = value;
  document.querySelector(".dialog-save").disabled = value;
}

function syncQuantityInput(input, unit) {
  const isWeight = unit === "kg";
  input.min = isWeight ? "0.001" : "1";
  input.step = isWeight ? "0.001" : "1";
  input.placeholder = isWeight ? "Ex.: 0,500" : "Ex.: 2";
}

function isValidQuantity(quantity, unit) {
  return Number.isFinite(quantity) && quantity > 0 && quantity <= 999 &&
    (unit === "kg"
      ? Math.abs(quantity * 1000 - Math.round(quantity * 1000)) < 1e-8
      : unit === "un" && Number.isInteger(quantity));
}

function updatePriceLabel(label, unit) {
  label.textContent = `Preço de cada ${unit === "kg" ? "kg" : "un"} (R$)`;
}

function render() {
  const picked = products.filter((product) => product.picked);
  const cartTotal = picked.reduce((sum, product) => sum + Number(product.price || 0) * product.quantity, 0);
  const listTotal = products.reduce((sum, product) => sum + Number(product.price || 0) * product.quantity, 0);
  document.querySelector("#cart-total").textContent = currency.format(cartTotal);
  document.querySelector("#list-total").textContent = currency.format(listTotal);
  document.querySelector("#picked-count").textContent = `${picked.length} ${picked.length === 1 ? "produto pego" : "produtos pegos"}`;
  document.querySelector("#progress-value").textContent = `${picked.length}/${products.length}`;
  document.querySelector("#footer-count").textContent = `${products.length} ${products.length === 1 ? "produto" : "produtos"}`;
  document.querySelector("#list-subtitle").textContent = products.length
    ? `${products.length} ${products.length === 1 ? "produto na lista" : "produtos na lista"}`
    : "Seus produtos para hoje";
  clearPickedButton.hidden = picked.length === 0;
  emptyState.hidden = products.length > 0;
  productList.replaceChildren(...products.map(makeProductRow));
}

function makeProductRow(product) {
  const row = document.createElement("article");
  row.className = `product-row${product.picked ? " picked" : ""}`;

  const pick = document.createElement("button");
  pick.className = "pick-button";
  pick.type = "button";
  pick.setAttribute("aria-label", product.picked ? `Desmarcar ${product.name} como pego` : `Marcar ${product.name} como pego`);
  pick.setAttribute("aria-pressed", String(product.picked));
  pick.textContent = product.picked ? "✓" : "";
  pick.addEventListener("click", () => updateProduct(product.id, { picked: !product.picked }));

  const info = document.createElement("div");
  info.className = "product-info";
  const title = document.createElement("div");
  title.className = "product-title";
  title.textContent = product.name;
  const quantity = document.createElement("div");
  quantity.className = "product-quantity";
  quantity.textContent = `Quantidade: ${quantityFormatter.format(Number(product.quantity))} ${product.unit || "un"}`;
  const subtotal = document.createElement("div");
  subtotal.className = "product-subtotal";
  subtotal.textContent = `Subtotal: ${currency.format(Number(product.price || 0) * Number(product.quantity))}`;
  info.append(title, quantity, subtotal);

  const price = document.createElement("label");
  price.className = "price-control";
  price.append(document.createTextNode(product.unit === "kg" ? "R$/kg" : "R$/un"));
  const priceInput = document.createElement("input");
  priceInput.type = "number";
  priceInput.min = "0";
  priceInput.step = "0.01";
  priceInput.placeholder = "0,00";
  priceInput.value = product.price === null || product.price === "" ? "" : Number(product.price).toFixed(2);
  priceInput.setAttribute("aria-label", `Preço de ${product.name}`);
  priceInput.addEventListener("change", () => {
    const value = priceInput.value.trim();
    updateProduct(product.id, { price: value === "" ? null : Number(value) });
  });
  price.append(priceInput);

  const total = document.createElement("div");
  total.className = "row-total";
  total.textContent = currency.format(Number(product.price || 0) * product.quantity);

  const actions = document.createElement("div");
  actions.className = "row-actions";
  const edit = document.createElement("button");
  edit.className = "icon-button edit";
  edit.type = "button";
  edit.title = "Editar produto";
  edit.setAttribute("aria-label", `Editar ${product.name}`);
  edit.textContent = "✎";
  edit.addEventListener("click", () => editProduct(product));
  const remove = document.createElement("button");
  remove.className = "icon-button delete";
  remove.type = "button";
  remove.title = "Remover produto";
  remove.setAttribute("aria-label", `Remover ${product.name}`);
  remove.textContent = "×";
  remove.addEventListener("click", () => deleteProduct(product));
  actions.append(edit, remove);

  row.append(pick, info, price, total, actions);
  return row;
}

async function loadProducts() {
  showMessage(listMessage, "");
  const { data, error } = await supabase
    .from("shopping_items")
    .select("id, name, quantity, unit, price, picked, created_at")
    .order("created_at", { ascending: true });
  if (error) {
    showMessage(listMessage, `Não foi possível carregar sua lista: ${error.message}`);
    return;
  }
  products = data;
  render();
}

async function updateProduct(id, changes) {
  const previous = products.find((item) => item.id === id);
  const { data, error } = await supabase
    .from("shopping_items")
    .update(changes)
    .eq("id", id)
    .select("id, name, quantity, unit, price, picked, created_at")
    .single();
  if (error) {
    showMessage(listMessage, `Não foi possível atualizar o produto: ${error.message}`);
    return false;
  }
  products = products.map((item) => item.id === id ? data : item);
  render();
  if (changes.picked === true && previous?.price == null) {
    showMessage(listMessage, "Produto marcado como pego. Informe o preço antes de finalizar a compra.");
  }
  return true;
}

function editProduct(product) {
  editingProductId = product.id;
  document.querySelector("#edit-name").value = product.name;
  editQuantity.value = String(product.quantity);
  editUnit.value = product.unit || "un";
  document.querySelector("#edit-price").value = product.price == null ? "" : Number(product.price).toFixed(2);
  syncQuantityInput(editQuantity, editUnit.value);
  updatePriceLabel(editPriceLabel, editUnit.value);
  showMessage(editMessage, "");
  editDialog.showModal();
  document.querySelector("#edit-name").focus();
}

function closeEditDialog() {
  if (editDialog.open) editDialog.close();
  editingProductId = null;
  editForm.reset();
  showMessage(editMessage, "");
}

async function deleteProduct(product) {
  if (!window.confirm(`Remover "${product.name}" da lista?`)) return;
  const { error } = await supabase.from("shopping_items").delete().eq("id", product.id);
  if (error) {
    showMessage(listMessage, `Não foi possível remover o produto: ${error.message}`);
    return;
  }
  products = products.filter((item) => item.id !== product.id);
  render();
}

function showApp(user) {
  if (currentUser?.id === user.id && !appView.hidden) return;
  currentUser = user;
  authView.hidden = true;
  appView.hidden = false;
  document.querySelector("#user-email").textContent = user.email || "Minha conta";
  loadProducts();
}

function showAuth() {
  currentUser = null;
  products = [];
  render();
  appView.hidden = true;
  authView.hidden = false;
}

authSwitch.addEventListener("click", () => {
  isSignUp = !isSignUp;
  authSubmit.innerHTML = isSignUp
    ? 'Criar minha conta <span aria-hidden="true">→</span>'
    : 'Entrar na minha lista <span aria-hidden="true">→</span>';
  authSwitch.innerHTML = isSignUp
    ? "Já tem conta? <strong>Entrar</strong>"
    : "Ainda não tem conta? <strong>Cadastre-se</strong>";
  document.querySelector("#password").autocomplete = isSignUp ? "new-password" : "current-password";
  showMessage(authMessage, "");
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (pending) return;
  const form = new FormData(authForm);
  const email = String(form.get("email")).trim();
  const password = String(form.get("password"));
  setPending(true);
  showMessage(authMessage, "");
  const result = isSignUp
    ? await supabase.auth.signUp({ email, password })
    : await supabase.auth.signInWithPassword({ email, password });
  setPending(false);
  if (result.error) {
    showMessage(authMessage, result.error.message);
    return;
  }
  if (isSignUp && !result.data.session) {
    showMessage(authMessage, "Conta criada! Confira seu e-mail para confirmar o cadastro.", true);
    return;
  }
  if (result.data.user) showApp(result.data.user);
});

productForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (pending) return;
  const nameInput = document.querySelector("#product-name");
  const priceInput = document.querySelector("#product-price");
  const name = nameInput.value.trim();
  const quantity = Number(productQuantity.value);
  const unit = productUnit.value;
  const price = priceInput.value.trim() === "" ? null : Number(priceInput.value);
  if (!name || !isValidQuantity(quantity, unit) ||
      (price !== null && (!Number.isFinite(price) || price < 0))) {
    showMessage(listMessage, "Confira o nome, a quantidade e a unidade do produto.");
    return;
  }
  setPending(true);
  showMessage(listMessage, "");
  const { data, error } = await supabase
    .from("shopping_items")
    .insert({ owner_id: currentUser.id, name, quantity, unit, price, picked: false })
    .select("id, name, quantity, unit, price, picked, created_at")
    .single();
  setPending(false);
  if (error) {
    showMessage(listMessage, `Não foi possível adicionar o produto: ${error.message}`);
    return;
  }
  products.push(data);
  render();
  productForm.reset();
  productQuantity.value = "1";
  syncQuantityInput(productQuantity, productUnit.value);
  nameInput.focus();
});

productUnit.addEventListener("change", () => {
  syncQuantityInput(productQuantity, productUnit.value);
  updatePriceLabel(productPriceLabel, productUnit.value);
});
editUnit.addEventListener("change", () => {
  syncQuantityInput(editQuantity, editUnit.value);
  updatePriceLabel(editPriceLabel, editUnit.value);
});

editForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (pending || !editingProductId) return;
  const name = document.querySelector("#edit-name").value.trim();
  const quantity = Number(editQuantity.value);
  const unit = editUnit.value;
  const priceValue = document.querySelector("#edit-price").value.trim();
  const price = priceValue === "" ? null : Number(priceValue);
  if (!name || !isValidQuantity(quantity, unit)) {
    showMessage(editMessage, "Informe um nome e uma quantidade válida para a unidade escolhida.");
    return;
  }
  if (price !== null && (!Number.isFinite(price) || price < 0)) {
    showMessage(editMessage, "O preço deve ser um valor igual ou maior que zero.");
    return;
  }
  setPending(true);
  showMessage(editMessage, "");
  const saved = await updateProduct(editingProductId, { name, quantity, unit, price });
  setPending(false);
  if (saved) {
    closeEditDialog();
    showMessage(listMessage, "Produto atualizado.", true);
  }
});

document.querySelector("#close-edit").addEventListener("click", closeEditDialog);
document.querySelector("#cancel-edit").addEventListener("click", closeEditDialog);
editDialog.addEventListener("close", () => {
  editingProductId = null;
  editForm.reset();
  showMessage(editMessage, "");
});
editDialog.addEventListener("click", (event) => {
  if (event.target === editDialog) closeEditDialog();
});

clearPickedButton.addEventListener("click", async () => {
  const ids = products.filter((item) => item.picked).map((item) => item.id);
  const { error } = await supabase.from("shopping_items").delete().in("id", ids);
  if (error) {
    showMessage(listMessage, `Não foi possível limpar os produtos pegos: ${error.message}`);
    return;
  }
  products = products.filter((item) => !item.picked);
  render();
});

document.querySelector("#sign-out").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  if (error) {
    showMessage(listMessage, `Não foi possível sair da conta: ${error.message}`);
    return;
  }
  showAuth();
});

if (!config.supabaseUrl || !config.supabaseAnonKey) {
  authSubmit.disabled = true;
  showMessage(authMessage, "Configure a URL e a chave pública do Supabase para começar.");
} else {
  supabase = createClient(config.supabaseUrl, config.supabaseAnonKey);
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) showMessage(authMessage, `Não foi possível verificar sua sessão: ${error.message}`);
  if (session?.user) showApp(session.user);
  supabase.auth.onAuthStateChange((_event, sessionState) => {
    if (sessionState?.user && !currentUser) showApp(sessionState.user);
    else if (!sessionState && currentUser) showAuth();
  });
}
