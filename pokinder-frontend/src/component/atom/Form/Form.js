function Form({ children, onSubmit, className }) {
  function handleSubmit(e) {
    e.preventDefault();
    onSubmit();
  }

  // NOTE: inputs display their own errors, the ones of the browser would be duplicated.
  return (
    <form className={className} onSubmit={handleSubmit} noValidate>
      {children}
    </form>
  );
}

export default Form;
