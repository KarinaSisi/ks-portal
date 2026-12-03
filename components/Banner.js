export default function Banner({ crumb, title, serif, photo }) {
  return (
    <header className={`banner${photo ? ' photo' : ''}`} style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
      <span className="crumb">[ {crumb} ]</span>
      <h1>{title}</h1>
      <span className="serif">{serif}</span>
    </header>
  );
}
