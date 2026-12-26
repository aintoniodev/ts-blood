declare namespace JSX {
  interface IntrinsicElements { div: { title: string }; span: {} }
}
const view = <span><i /><div title={42}/><div /></span>;
