import { redirect } from 'next/navigation';

export default function Home() {
  // Sederhanakan dengan langsung redirect ke login untuk saat ini
  redirect('/login');
}
