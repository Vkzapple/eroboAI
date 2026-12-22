const skills = [
  [
    'Find sources',
    'Use specific terms, then compare titles, authors and publication dates.',
    'Menelusuri sumber',
    'Gunakan kata kunci yang spesifik, lalu bandingkan judul, penulis, dan tahun terbit.',
  ],
  [
    'Evaluate evidence',
    'Open the DOI. Check how the authors collected data and what their results support.',
    'Menilai bukti',
    'Buka artikel melalui DOI. Periksa cara penulis mengumpulkan data dan apakah hasilnya mendukung kesimpulan.',
  ],
  [
    'Cite accurately',
    'Check the publisher’s record and match your references to the required citation style.',
    'Mengutip dengan tepat',
    'Cocokkan data artikel dengan laman penerbit dan ikuti gaya sitasi yang diminta.',
  ],
]
export default function ResearchSkills({ en }: { en: boolean }) {
  return (
    <section className="skills">
      <h2>{en ? 'Research skills' : 'Keterampilan riset'}</h2>
      {skills.map(([name, detail, id, description]) => (
        <details key={name}>
          <summary>{en ? name : id}</summary>
          <p>{en ? detail : description}</p>
        </details>
      ))}
    </section>
  )
}
