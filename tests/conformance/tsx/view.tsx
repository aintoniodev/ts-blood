declare namespace JSX {
  interface IntrinsicElements { div: { title: string }; span: {} }
}
function view(title: string) {
  return <div title={title}><span>It's {title.toUpperCase()}</span></div>;
}
