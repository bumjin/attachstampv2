'use client';

import { FormEvent, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { ApiClient, AuthResponse } from '@/lib/api/client';

interface LoginPageProps {
  onLogin: (auth: AuthResponse) => void;
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin1234');
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    try {
      onLogin(await new ApiClient().login(username, password));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '로그인 실패');
    }
  }

  return (
    <main className="login-shell">
      <form className="login-panel" onSubmit={submit}>
        <div className="brand-mark">
          <KeyRound size={28} aria-hidden />
        </div>
        <h1>첨부 날인 시스템</h1>
        <label>
          아이디
          <input value={username} onChange={(event) => setUsername(event.target.value)} />
        </label>
        <label>
          비밀번호
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        {error && <p className="form-error">{error}</p>}
        <button type="submit">로그인</button>
      </form>
    </main>
  );
}
