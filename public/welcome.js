const el = (id) => document.getElementById(id);
const route = location.pathname.toLowerCase().replace(/\/$/, "");
const pages = {
  "/login": ["Log in", "email password"],
  "/signup": ["Create account", "name email password confirm"],
  "/forgot-password": ["Send reset link", "email"],
  "/reset-password": ["Reset password", "password confirm"],
};
if (route === "/api-docs") {
  el("home").hidden = true;
  el("docs").hidden = false;
  fetch("/documentation")
    .then((r) => r.text())
    .then((text) => (el("reference").textContent = text))
    .catch(
      () => (el("reference").textContent = "Unable to load documentation."),
    );
} else if (pages[route]) {
  const [title, list] = pages[route],
    form = el("auth"),
    submit = el("submit"),
    result = el("result");
  const token = location.hash.slice(1);
  if (token) history.replaceState(null, "", route);
  el("home").hidden = true;
  el("account").hidden = false;
  el("forgot").hidden = route !== "/login";
  document.title = title + " | ProjectHub";
  el("title").textContent = submit.textContent = title;
  el("hint").textContent = list.includes("confirm")
    ? "Use 10 or more characters, including uppercase, lowercase and a number."
    : route === "/login"
      ? "Welcome back to your workspace."
      : "Enter your account email to request a secure link.";
  if (location.search === "?logout") result.textContent = "Logged out.";
  if (location.search === "?reset")
    result.textContent = "Password updated. Log in with your new password.";
  if (route === "/reset-password" && !token) {
    form.hidden = true;
    result.textContent = "Open the link in your email or request a new one.";
    el("forgot").hidden = false;
  }
  for (const key of list.split(" ")) {
    const label = document.createElement("label"),
      input = document.createElement("input"),
      row = document.createElement("div");
    label.htmlFor = input.id = input.name = key;
    label.textContent = {
      name: "Full name",
      email: "Email address",
      password: "Password",
      confirm: "Confirm password",
    }[key];
    input.required = true;
    input.type =
      key === "name" ? "text" : key === "email" ? "email" : "password";
    input.autocomplete =
      input.type === "password"
        ? route === "/login"
          ? "current-password"
          : "new-password"
        : key;
    row.append(input);
    if (input.type === "password") {
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "light";
      toggle.textContent = "Show";
      toggle.onclick = () => {
        input.type = input.type === "password" ? "text" : "password";
        toggle.textContent = input.type === "password" ? "Show" : "Hide";
      };
      row.append(toggle);
      if (route !== "/login") input.minLength = 10;
    }
    el("fields").append(label, row);
  }
  form.onsubmit = async (event) => {
    event.preventDefault();
    submit.disabled = true;
    result.className = "";
    result.textContent = "Working…";
    try {
      const data = Object.fromEntries(new FormData(form));
      if (data.confirm && data.password !== data.confirm)
        throw new Error("Passwords must match.");
      delete data.confirm;
      if (route === "/reset-password") data.token = token;
      const r = await fetch("/api/auth" + route, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-ProjectHub": "1" },
        body: JSON.stringify(data),
      });
      const json = await r.json();
      if (!r.ok) throw new Error(json.error.message);
      if (route === "/forgot-password") result.textContent = json.data.message;
      else
        location.replace(
          route === "/reset-password"
            ? "/login?reset"
            : route === "/signup"
              ? "/dashboard?created"
              : "/dashboard",
        );
    } catch (error) {
      result.className = "error";
      result.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  };
}
