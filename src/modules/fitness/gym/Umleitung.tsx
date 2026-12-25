// Die frühere Gym-Seite gibt es nicht mehr, alte Links landen auf Fitness.
import { Navigate } from 'react-router-dom'

export default function Umleitung() {
  return <Navigate to="/fitness" replace />
}
