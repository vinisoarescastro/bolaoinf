/** `aviso` fica desligado na compra, onde o aceite já é uma caixa a marcar. */
export default function CamposCadastro({ aviso = true }: { aviso?: boolean }) {
  return (
    <>
      <label>Nome completo<input name="nome" required maxLength={100} autoComplete="name" /></label>
      <label>CPF<input name="cpf" inputMode="numeric" placeholder="000.000.000-00" required /></label>
      <label>Data de nascimento
        <input type="date" name="nascimento" required />
        <span className="ajuda">Ela será sua senha de acesso. Confira antes de continuar.</span>
      </label>
      <label>E-mail
        <input type="email" name="email" required maxLength={120} autoComplete="email" />
        <span className="ajuda">Usado para gerar o Pix.</span>
      </label>
      {aviso && (
        <p className="ajuda">
          Ao cadastrar, você declara que leu o <a href="/regulamento" target="_blank">Regulamento e Termos de Uso</a> e a{" "}
          <a href="/privacidade" target="_blank">Política de Privacidade</a>.
        </p>
      )}
    </>
  );
}
