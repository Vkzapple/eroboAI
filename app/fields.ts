export const fields = [
  ['Robotika', 'Robotics'],
  ['Rover', 'Rover'],
  ['Robot sepak bola', 'Robot soccer'],
  ['RoboCup', 'RoboCup'],
  ['Drone', 'Drone'],
  ['AI & pembelajaran mesin', 'Machine learning'],
  ['Visi komputer', 'Computer vision'],
  ['Energi terbarukan', 'Renewable energy'],
  ['Kualitas air', 'Water quality'],
  ['Iklim', 'Climate'],
  ['Pertanian', 'Agriculture'],
  ['Kesehatan', 'Health'],
  ['Pendidikan', 'Education'],
  ['Ekonomi', 'Economics'],
  ['Psikologi', 'Psychology'],
  ['Astronomi', 'Astronomy'],
  ['Matematika', 'Mathematics'],
  ['Ilmu material', 'Materials science'],
  ['Olahraga', 'Sport'],
  ['Sosiologi', 'Sociology'],
  ['Sejarah', 'History'],
  ['Musik', 'Music'],
]

const bySubject = (names: string[]) => fields.filter(([, name]) => names.includes(name))
export const suggestedFields = bySubject(['Robotics', 'Machine learning', 'Climate', 'Psychology'])
export const featuredFields = bySubject([
  'Drone',
  'Computer vision',
  'Renewable energy',
  'Water quality',
  'Agriculture',
  'Health',
])
