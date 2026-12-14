import axios from 'axios';

const FUNCTION_URL = 'https://pvxsjehbbajijwkkemkl.supabase.co/functions/v1/claude';
const ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export async function askAboutPaper(
  question: string,
  title: string,
  abstract: string
): Promise<string> {
  const res = await axios.post(
    FUNCTION_URL,
    { question, title, abstract },
    { headers: { Authorization: `Bearer ${ANON_KEY}` } }
  );
  if (res.data.error) throw new Error(res.data.error);
  return res.data.answer as string;
}
