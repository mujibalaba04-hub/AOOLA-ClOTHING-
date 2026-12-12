const CART_STORAGE_KEY = "aoola-cart";
const FAVORITES_STORAGE_KEY = "aoola-favorites";

function readStoredItems(key) {
  const storedItems = localStorage.getItem(key);
  if (storedItems === null) {
    return [];
  }

  const items = JSON.parse(storedItems);
  if (!Array.isArray(items)) {
    throw new TypeError(`Expected an array in localStorage for "${key}".`);
  }

  return items;
}

function getProductDetails(card) {
  const titleElement = card.querySelector(".product-summary h3");
  const imageElement = card.querySelector(".product-gallery > img");
  const priceElement = card.querySelector(".current-price");
  const descriptionElement = card.querySelector(".product-description");

  if (!titleElement || !imageElement || !priceElement) {
    throw new Error("A product card is missing its title, image, or price.");
  }

  const title = titleElement.textContent.trim();
  const image = imageElement.getAttribute("src");
  if (!title || !image) {
    throw new Error("A product card must have a title and image source.");
  }

  return {
    id: image,
    title,
    image,
    price: priceElement.textContent.trim(),
    description: descriptionElement?.textContent.trim() ?? "",
  };
}

function favoriteMatchesProduct(favorite, product) {
  if (typeof favorite === "string") {
    return (
      favorite === product.id ||
      favorite.endsWith(`|${product.image}`)
    );
  }
  return favorite && favorite.image === product.image;
}

function getProductQuantity(product) {
  if (product.quantity === undefined) {
    return 1;
  }
  if (!Number.isInteger(product.quantity) || product.quantity < 1) {
    throw new TypeError("Cart item quantities must be positive whole numbers.");
  }
  return product.quantity;
}

function addCountBadge(svg, className, label) {
  const wrapper = document.createElement("span");
  wrapper.className = `nav-count-icon ${className}`;

  const badge = document.createElement("span");
  badge.className = "nav-count-badge";
  badge.dataset.count = "0";
  badge.textContent = "0";
  badge.setAttribute("aria-label", label);
  badge.setAttribute("aria-live", "polite");

  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", label);
  wrapper.append(svg, badge);
  return { wrapper, badge };
}

function createNavigationLink(svg, label, href) {
  const link = document.createElement("a");
  link.href = href;
  link.setAttribute("aria-label", label);
  if (href.startsWith("#")) {
    link.dataset.navPlaceholder = "";
  }
  link.append(svg);
  return link;
}

const navigationActions = document.querySelector("header .navigation > .icon");
let cartCounter;
let favoritesCounter;

if (navigationActions) {
  const existingActions = navigationActions.querySelector(":scope > a");
  const navigationIcons = existingActions
    ? existingActions.querySelectorAll(":scope > svg")
    : [];
  if (existingActions && navigationIcons.length >= 3) {
    const searchLink = createNavigationLink(
      navigationIcons[0],
      "Search",
      "#search",
    );
    const cartLink = createNavigationLink(
      navigationIcons[1],
      "Shopping cart",
      "./cart.html",
    );
    const favoritesLink = createNavigationLink(
      navigationIcons[2],
      "Favorites",
      "./favorites.html",
    );
    cartCounter = addCountBadge(navigationIcons[1], "nav-cart", "Cart items");
    favoritesCounter = addCountBadge(
      navigationIcons[2],
      "nav-favorites",
      "Favorite items",
    );
    cartLink.replaceChildren(cartCounter.wrapper);
    favoritesLink.replaceChildren(favoritesCounter.wrapper);
    existingActions.replaceWith(searchLink, cartLink, favoritesLink);
  }
}

function updateNavigationCounts() {
  if (cartCounter) {
    const count = readStoredItems(CART_STORAGE_KEY).reduce(
      (total, product) => total + getProductQuantity(product),
      0,
    );
    cartCounter.badge.dataset.count = String(count);
    cartCounter.badge.textContent = String(count);
  }

  if (favoritesCounter) {
    const favorites = readStoredItems(FAVORITES_STORAGE_KEY);
    favoritesCounter.badge.dataset.count = String(favorites.length);
    favoritesCounter.badge.textContent = String(favorites.length);
  }
}

function updateFavoriteButtons() {
  const favorites = readStoredItems(FAVORITES_STORAGE_KEY);
  document
    .querySelectorAll(".product-gallery-actions button[aria-label*='wishlist']")
    .forEach((button) => {
      const card = button.closest(".product-card");
      if (!card) {
        return;
      }

      const product = getProductDetails(card);
      const isFavorite = favorites.some((favorite) =>
        favoriteMatchesProduct(favorite, product),
      );
      button.setAttribute("aria-pressed", String(isFavorite));
      button.setAttribute(
        "aria-label",
        `${isFavorite ? "Remove" : "Add"} ${product.title} ${
          isFavorite ? "from" : "to"
        } wishlist`,
      );
    });
}

function renderFavoritesPage() {
  const favoriteItemsElement = document.querySelector("[data-favorite-items]");
  const emptyMessage = document.querySelector("[data-favorites-empty]");
  if (!favoriteItemsElement || !emptyMessage) {
    return;
  }

  const favorites = readStoredItems(FAVORITES_STORAGE_KEY);
  favoriteItemsElement.replaceChildren();
  emptyMessage.hidden = favorites.length > 0;

  favorites.forEach((favorite, index) => {
    let product;
    if (typeof favorite === "string") {
      const separatorIndex = favorite.indexOf("|");
      product = {
        id: favorite,
        title:
          separatorIndex === -1
            ? "Saved favorite"
            : favorite.slice(0, separatorIndex),
        image:
          separatorIndex === -1 ? "" : favorite.slice(separatorIndex + 1),
        price: "",
        description: "",
      };
    } else if (
      favorite &&
      typeof favorite.title === "string" &&
      typeof favorite.image === "string"
    ) {
      product = favorite;
    } else {
      throw new TypeError("The favorites list contains an invalid product.");
    }

    const item = document.createElement("article");
    item.className = "favorite-item";

    if (product.image) {
      const image = document.createElement("img");
      image.src = product.image;
      image.alt = product.title;
      image.loading = "lazy";
      item.append(image);
    }

    const details = document.createElement("div");
    details.className = "favorite-item-details";

    const title = document.createElement("h2");
    title.textContent = product.title;
    details.append(title);

    if (product.description) {
      const description = document.createElement("p");
      description.textContent = product.description;
      details.append(description);
    }

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "favorite-remove-button";
    removeButton.dataset.removeFavorite = String(index);
    removeButton.setAttribute("aria-label", `Remove ${product.title} from favorites`);
    removeButton.textContent = "Remove";

    item.append(details, removeButton);
    favoriteItemsElement.append(item);
  });
}

function renderCartPage() {
  const cartItemsElement = document.querySelector("[data-cart-items]");
  const emptyMessage = document.querySelector("[data-cart-empty]");
  const summary = document.querySelector("[data-cart-summary]");
  const checkoutLink = document.querySelector("[data-checkout-link]");
  if (
    !cartItemsElement ||
    !emptyMessage ||
    !summary ||
    !checkoutLink
  ) {
    return;
  }

  const cartItems = readStoredItems(CART_STORAGE_KEY);
  cartItemsElement.replaceChildren();
  emptyMessage.hidden = cartItems.length > 0;
  summary.hidden = cartItems.length === 0;
  checkoutLink.hidden = cartItems.length === 0;

  cartItems.forEach((product, index) => {
    if (
      !product ||
      typeof product.title !== "string" ||
      typeof product.image !== "string"
    ) {
      throw new TypeError("The cart contains an invalid product.");
    }

    const quantity = getProductQuantity(product);

    const item = document.createElement("article");
    item.className = "cart-item";

    const image = document.createElement("img");
    image.src = product.image;
    image.alt = product.title;
    image.loading = "lazy";

    const details = document.createElement("div");
    details.className = "cart-item-details";

    const title = document.createElement("h2");
    title.textContent = product.title;

    const actions = document.createElement("div");
    actions.className = "cart-item-actions";

    const quantityControls = document.createElement("div");
    quantityControls.className = "cart-quantity-controls";

    const decreaseButton = document.createElement("button");
    decreaseButton.type = "button";
    decreaseButton.className = "cart-quantity-button";
    decreaseButton.dataset.cartIndex = String(index);
    decreaseButton.dataset.quantityDelta = "-1";
    decreaseButton.disabled = quantity === 1;
    decreaseButton.setAttribute("aria-label", `Decrease ${product.title} quantity`);
    decreaseButton.textContent = "−";

    const quantityValue = document.createElement("span");
    quantityValue.className = "cart-quantity-value";
    quantityValue.textContent = String(quantity);
    quantityValue.setAttribute("aria-live", "polite");

    const increaseButton = document.createElement("button");
    increaseButton.type = "button";
    increaseButton.className = "cart-quantity-button";
    increaseButton.dataset.cartIndex = String(index);
    increaseButton.dataset.quantityDelta = "1";
    increaseButton.setAttribute("aria-label", `Increase ${product.title} quantity`);
    increaseButton.textContent = "+";

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "cart-remove-button";
    removeButton.dataset.removeCartItem = String(index);
    removeButton.textContent = "Remove";

    quantityControls.append(decreaseButton, quantityValue, increaseButton);
    actions.append(quantityControls, removeButton);
    details.append(title);
    item.append(image, details, actions);
    cartItemsElement.append(item);
  });
}

function renderCheckoutPage() {
  const itemsElement = document.querySelector("[data-checkout-items]");
  const emptyMessage = document.querySelector("[data-checkout-empty]");
  if (!itemsElement || !emptyMessage) {
    return;
  }

  const cartItems = readStoredItems(CART_STORAGE_KEY);
  itemsElement.replaceChildren();
  emptyMessage.hidden = cartItems.length > 0;

  cartItems.forEach((product) => {
    if (
      !product ||
      typeof product.title !== "string"
    ) {
      throw new TypeError("The cart contains an invalid product.");
    }

    const quantity = getProductQuantity(product);

    const row = document.createElement("li");
    row.className = "checkout-item";

    row.textContent = `${product.title} × ${quantity}`;
    itemsElement.append(row);
  });
}

document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) {
    return;
  }

  const placeholderLink = target.closest("[data-nav-placeholder]");
  if (placeholderLink) {
    event.preventDefault();
    return;
  }

  const removeButton = target.closest("[data-remove-cart-item]");
  if (removeButton) {
    const index = Number(removeButton.dataset.removeCartItem);
    const cartItems = readStoredItems(CART_STORAGE_KEY);
    if (!Number.isInteger(index) || index < 0 || index >= cartItems.length) {
      throw new RangeError("The cart item selected for removal does not exist.");
    }

    cartItems.splice(index, 1);
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    updateNavigationCounts();
    renderCartPage();
    renderCheckoutPage();
    return;
  }

  const removeFavoriteButton = target.closest("[data-remove-favorite]");
  if (removeFavoriteButton) {
    const index = Number(removeFavoriteButton.dataset.removeFavorite);
    const favorites = readStoredItems(FAVORITES_STORAGE_KEY);
    if (!Number.isInteger(index) || index < 0 || index >= favorites.length) {
      throw new RangeError("The favorite selected for removal does not exist.");
    }

    favorites.splice(index, 1);
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    updateFavoriteButtons();
    updateNavigationCounts();
    renderFavoritesPage();
    return;
  }

  const quantityButton = target.closest("[data-quantity-delta]");
  if (quantityButton) {
    const index = Number(quantityButton.dataset.cartIndex);
    const delta = Number(quantityButton.dataset.quantityDelta);
    const cartItems = readStoredItems(CART_STORAGE_KEY);
    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index >= cartItems.length ||
      !Number.isInteger(delta) ||
      Math.abs(delta) !== 1
    ) {
      throw new RangeError("The cart quantity control has invalid item data.");
    }

    const quantity = getProductQuantity(cartItems[index]) + delta;
    if (quantity < 1) {
      throw new RangeError("A cart product quantity cannot be less than one.");
    }

    cartItems[index].quantity = quantity;
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    updateNavigationCounts();
    renderCartPage();
    renderCheckoutPage();
    return;
  }

  const addToCartButton = target.closest(
    ".product-card .cart a.btn-left.secondary-btn",
  );
  if (addToCartButton) {
    event.preventDefault();
    const card = addToCartButton.closest(".product-card");
    if (!card) {
      throw new Error("The Add to Cart button is not inside a product card.");
    }

    const cartItems = readStoredItems(CART_STORAGE_KEY);
    const product = getProductDetails(card);
    const existingProduct = cartItems.find((item) => item.id === product.id);
    if (existingProduct) {
      existingProduct.quantity = getProductQuantity(existingProduct) + 1;
    } else {
      cartItems.push({ ...product, quantity: 1 });
    }
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    updateNavigationCounts();
    renderCartPage();
    renderCheckoutPage();
    return;
  }

  const favoriteButton = target.closest(
    ".product-gallery-actions button[aria-label*='wishlist']",
  );
  if (!favoriteButton) {
    return;
  }

  const card = favoriteButton.closest(".product-card");
  if (!card) {
    throw new Error("A wishlist button is not inside a product card.");
  }

  const product = getProductDetails(card);
  const favorites = readStoredItems(FAVORITES_STORAGE_KEY);
  const favoriteIndex = favorites.findIndex((favorite) =>
    favoriteMatchesProduct(favorite, product),
  );
  if (favoriteIndex === -1) {
    favorites.push(product);
  } else {
    favorites.splice(favoriteIndex, 1);
  }

  localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
  updateFavoriteButtons();
  updateNavigationCounts();
  renderFavoritesPage();
});

window.addEventListener("storage", (event) => {
  if (
    event.key === null ||
    event.key === CART_STORAGE_KEY ||
    event.key === FAVORITES_STORAGE_KEY
  ) {
    updateFavoriteButtons();
    updateNavigationCounts();
    renderCartPage();
    renderCheckoutPage();
    renderFavoritesPage();
  }
});

updateFavoriteButtons();
updateNavigationCounts();
renderCartPage();
renderCheckoutPage();
renderFavoritesPage();
