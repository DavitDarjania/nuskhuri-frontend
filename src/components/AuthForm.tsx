import { FormEvent, useState } from "react";

type AuthFormProps = {
  mode: "login" | "register";
  error: string | null;
  loading: boolean;
  onSubmit: (email: string, password: string) => Promise<void>;
  onSwitch: () => void;
};

export function AuthForm({ mode, error, loading, onSubmit, onSwitch }: AuthFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    await onSubmit(email, password);
  }

  const isRegister = mode === "register";

  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <div>
          <p className="eyebrow">Nuskhuri OCR</p>
          <h1>{isRegister ? "Create account" : "Sign in"}</h1>
          <p className="muted">
            {isRegister
              ? "Create a private workspace for saved OCR documents."
              : "Access your manuscript library and saved OCR pages."}
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              autoComplete={isRegister ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>

          {error && <p className="form-error">{error}</p>}

          <button className="primary-action" type="submit" disabled={loading}>
            {loading ? "Please wait..." : isRegister ? "Register" : "Login"}
          </button>
        </form>

        <button className="text-action" type="button" onClick={onSwitch}>
          {isRegister ? "Already have an account? Login" : "Need an account? Register"}
        </button>
      </section>
    </main>
  );
}
