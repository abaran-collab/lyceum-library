const BOOKS_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQRRG0jlujWggsYKy-sdmvIUBvITExxAACjY7KHJo7FHCCSjKXbA2skhQOoq6dQK-GETtLXvV15xIKP/pub?gid=0&single=true&output=csv";

const EVENTS_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQRRG0jlujWggsYKy-sdmvIUBvITExxAACjY7KHJo7FHCCSjKXbA2skhQOoq6dQK-GETtLXvV15xIKP/pub?gid=6119733&single=true&output=csv";

const READERS_FORM = "https://docs.google.com/forms/d/e/1FAIpQLSfyZJ4Mo436HuOJ_UP4l3Dv6zuhzUdaxpkkwv5MuhczHpzNJQ/viewform?usp=header";

const BOOKINGS_FORM = "https://docs.google.com/forms/d/e/1FAIpQLSdMoaGyncdL3BLWHJzc7W2dMvEvAOIPkUv8vGI47DSPropL6g/viewform?usp=header";

let books = [];

function parseCSV(text) {
  text = text.replace(/^\uFEFF/, "");

  const firstLine = text.split(/\r?\n/)[0];
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semicolonCount = (firstLine.match(/;/g) || []).length;
  const separator = semicolonCount > commaCount ? ";" : ",";

  const rows = [];
  let row = [];
  let value = "";
  let quotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (char === '"' && quotes && text[i + 1] === '"') {
      value += '"';
      i++;
    } else if (char === '"') {
      quotes = !quotes;
    } else if (char === separator && !quotes) {
      row.push(value.trim());
      value = "";
    } else if ((char === "\n" || char === "\r") && !quotes) {
      row.push(value.trim());

      if (row.some(cell => cell !== "")) {
        rows.push(row);
      }

      row = [];
      value = "";

      if (char === "\r" && text[i + 1] === "\n") {
        i++;
      }
    } else {
      value += char;
    }
  }

  if (value !== "" || row.length > 0) {
    row.push(value.trim());
    rows.push(row);
  }

  if (rows.length < 2) {
    return [];
  }

  const headers = rows.shift().map(header =>
    header.replace(/^\uFEFF/, "").trim()
  );

  return rows.map(row => {
    const item = {};

    headers.forEach((header, index) => {
      item[header] = (row[index] || "").trim();
    });

    return item;
  });
}

async function loadCSV(url) {
  const response = await fetch(url, { cache: "no-store" });

  if (!response.ok) {
    throw new Error("Помилка завантаження таблиці");
  }

  const text = await response.text();

  if (text.includes("<!DOCTYPE html>") || text.includes("<html")) {
    throw new Error("Google повернув сторінку замість CSV");
  }

  return parseCSV(text);
}

async function loadBooks() {
  const message = document.getElementById("booksMessage");

  try {
    books = await loadCSV(BOOKS_URL);

    if (books.length === 0) {
      throw new Error("Таблиця не містить книг");
    }

    showBooks(books);
    showNewBooks();
    fillGenres();

    message.textContent = "Книги завантажено.";
  } catch (error) {
    message.textContent = "Не вдалося завантажити книги. " + error.message;
  }
}

function showBooks(list) {
  const container = document.getElementById("booksList");
  container.innerHTML = "";

  if (list.length === 0) {
    container.textContent = "Книг не знайдено.";
    return;
  }

  list.forEach(book => {
    const card = document.createElement("div");
    card.className = "book-card";

    const image = document.createElement("img");
    image.src = book["URL_обкладинки"] || "";
    image.alt = "Обкладинка книги";
    image.onerror = () => image.style.display = "none";

    const title = document.createElement("h3");
    title.className = "text-xl font-bold mb-2";
    title.textContent = book["Назва"] || "";

    const author = document.createElement("p");
    author.textContent = "Автор: " + (book["Автор"] || "");

    const genre = document.createElement("p");
    genre.textContent = "Жанр: " + (book["Жанр"] || "");

    const year = document.createElement("p");
    year.textContent = "Рік: " + (book["Рік"] || "");

    const status = document.createElement("p");
    status.className = "my-2 font-semibold";
    status.textContent = "Статус: " + (book["Статус"] || "");

    const description = document.createElement("p");
    description.className = "text-sm text-slate-600 my-3";
    description.textContent = book["Опис"] || "";

    card.append(image, title, author, genre, year, status, description);

    if ((book["Статус"] || "").trim().toLowerCase() === "вільна") {
      const button = document.createElement("button");
      button.className = "main-button w-full";
      button.textContent = "Забронювати";

      button.onclick = () => {
        document.getElementById("bookingBook").value = book["Назва"] || "";
        document.getElementById("bookingId").value = book["ID"] || "";
        document.getElementById("booking").scrollIntoView({
          behavior: "smooth"
        });
      };

      card.append(button);
    }

    container.append(card);
  });
}

function fillGenres() {
  const select = document.getElementById("genreFilter");
  select.innerHTML = '<option value="">Усі жанри</option>';

  const genres = [...new Set(
    books.map(book => book["Жанр"]).filter(Boolean)
  )];

  genres.forEach(genre => {
    const option = document.createElement("option");
    option.value = genre;
    option.textContent = genre;
    select.append(option);
  });
}

function filterBooks() {
  const search = document.getElementById("search").value.toLowerCase();
  const genre = document.getElementById("genreFilter").value;
  const status = document.getElementById("statusFilter").value;

  const filtered = books.filter(book => {
    const title = (book["Назва"] || "").toLowerCase();
    const author = (book["Автор"] || "").toLowerCase();

    const matchesSearch =
      title.includes(search) || author.includes(search);

    const matchesGenre =
      !genre || book["Жанр"] === genre;

    const matchesStatus =
      !status || book["Статус"] === status;

    return matchesSearch && matchesGenre && matchesStatus;
  });

  showBooks(filtered);
}

function showNewBooks() {
  const container = document.getElementById("newBooks");
  container.innerHTML = "";

  const newBooks = books.filter(book =>
    (book["Новинка"] || "").trim().toLowerCase() === "так"
  );

  if (newBooks.length === 0) {
    container.textContent = "Новинок поки немає.";
    return;
  }

  newBooks.forEach(book => {
    const card = document.createElement("div");
    card.className = "book-card";

    const image = document.createElement("img");
    image.src = book["URL_обкладинки"] || "";
    image.alt = "Обкладинка книги";
    image.onerror = () => image.style.display = "none";

    const title = document.createElement("h3");
    title.className = "text-xl font-bold";
    title.textContent = book["Назва"] || "";

    const author = document.createElement("p");
    author.textContent = "Автор: " + (book["Автор"] || "");

    card.append(image, title, author);
    container.append(card);
  });
}

async function loadEvents() {
  const container = document.getElementById("eventsList");
  const message = document.getElementById("eventsMessage");

  try {
    const events = await loadCSV(EVENTS_URL);
    container.innerHTML = "";

    events.forEach(event => {
      const card = document.createElement("div");
      card.className = "event-card";

      const image = document.createElement("img");
      image.src = event["URL_банера"] || "";
      image.alt = "Банер події";
      image.onerror = () => image.style.display = "none";

      const title = document.createElement("h3");
      title.className = "text-xl font-bold mb-2";
      title.textContent = event["Назва_події"] || "";

      const date = document.createElement("p");
      date.textContent = "Дата: " + (event["Дата"] || "");

      const time = document.createElement("p");
      time.textContent = "Час: " + (event["Час"] || "");

      const place = document.createElement("p");
      place.textContent = "Місце: " + (event["Місце"] || "");

      const description = document.createElement("p");
      description.className = "mt-3 text-slate-600";
      description.textContent = event["Опис"] || "";

      card.append(image, title, date, time, place, description);
      container.append(card);
    });

    message.textContent = "Події завантажено.";
  } catch (error) {
    message.textContent = "Не вдалося завантажити події. " + error.message;
  }
}

function createTicketNumber() {
  return "LIB-2026-" + Math.floor(100 + Math.random() * 900);
}

document.getElementById("registrationForm").addEventListener("submit", function(event) {
  event.preventDefault();

  const name = document.getElementById("readerName").value.trim();
  const readerClass = document.getElementById("readerClass").value.trim();
  const email = document.getElementById("readerEmail").value.trim();
  const ticketNumber = createTicketNumber();

  document.getElementById("ticketNumber").textContent = ticketNumber;
  document.getElementById("ticketName").textContent = name;
  document.getElementById("ticketClass").textContent = readerClass;

  const qr = document.getElementById("qrcode");
  qr.innerHTML = "";

  new QRCode(qr, {
    text: ticketNumber + " | " + name + " | " + readerClass,
    width: 130,
    height: 130
  });

  document.getElementById("ticket").classList.remove("hidden");

  const formUrl = READERS_FORM;
  window.open(formUrl, "_blank");

  alert("Твій номер читацького квитка: " + ticketNumber +
    "\nВнеси свої дані у відкриту Google Форму.");

  this.reset();
});

document.getElementById("printTicket").addEventListener("click", function() {
  const qrCanvas = document.querySelector("#qrcode canvas");

  if (!qrCanvas) {
    alert("QR-код ще не створено.");
    return;
  }

  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 420;

  const context = canvas.getContext("2d");

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "#312e81";
  context.font = "bold 34px Arial";
  context.textAlign = "center";
  context.fillText("BOOKSPACE", 300, 60);

  context.fillStyle = "#333333";
  context.font = "24px Arial";
  context.fillText("Електронний читацький квиток", 300, 110);

  context.font = "22px Arial";
  context.fillText("Номер: " + document.getElementById("ticketNumber").textContent, 300, 165);
  context.fillText("Читач: " + document.getElementById("ticketName").textContent, 300, 205);
  context.fillText("Клас: " + document.getElementById("ticketClass").textContent, 300, 245);

  const qrImage = new Image();
  qrImage.onload = function() {
    context.drawImage(qrImage, 225, 270, 150, 150);

    const link = document.createElement("a");
    link.download = "BOOKSPACE_ticket.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  qrImage.src = qrCanvas.toDataURL("image/png");
});

document.getElementById("bookingForm").addEventListener("submit", function(event) {
  event.preventDefault();

  const bookName = document.getElementById("bookingBook").value;
  const bookId = document.getElementById("bookingId").value;
  const reader = document.getElementById("bookingReader").value.trim();
  const ticket = document.getElementById("bookingTicket").value.trim();

  if (!bookName || !bookId) {
    document.getElementById("bookingMessage").textContent =
      "Спочатку обери книгу в каталозі.";
    return;
  }

  alert(
    "Перенеси ці дані у Google Форму:\n" +
    "ID книги: " + bookId + "\n" +
    "Назва книги: " + bookName + "\n" +
    "ПІБ читача: " + reader + "\n" +
    "Номер квитка: " + ticket
  );

  window.open(BOOKINGS_FORM, "_blank");
});

document.getElementById("search").addEventListener("input", filterBooks);
document.getElementById("genreFilter").addEventListener("change", filterBooks);
document.getElementById("statusFilter").addEventListener("change", filterBooks);

loadBooks();
loadEvents();