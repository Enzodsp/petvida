import { decode } from 'base64-arraybuffer';
import { File } from 'expo-file-system';
import { supabase, SUPABASE_BUCKET } from '../config/supabase-init';

export async function uploadImagem(uriLocal, pasta = 'pets') {
  if (!uriLocal || !uriLocal.trim()) {
    throw new Error('Nenhuma imagem foi informada para envio.');
  }

  const uriLimpa = uriLocal.trim();

  if (uriLimpa.startsWith('http://') || uriLimpa.startsWith('https://')) {
    return uriLimpa;
  }

  try {
    const arquivo = new File(uriLimpa);
    const base64 = await arquivo.base64();

    if (!base64) {
      throw new Error('Não foi possível ler o arquivo de imagem selecionado.');
    }

    const arrayBuffer = decode(base64);
    const nomeArquivo = `${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`;
    const caminho = `${pasta}/${nomeArquivo}`;

    const { error: uploadError } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .upload(caminho, arrayBuffer, {
        contentType: 'image/jpeg',
        upsert: false,
      });

    if (uploadError) {
      console.error('Erro no upload para o Supabase Storage:', uploadError);
      throw new Error(
        'Não foi possível enviar a imagem para a nuvem. Verifique sua conexão e tente novamente.'
      );
    }

    const { data } = supabase.storage
      .from(SUPABASE_BUCKET)
      .getPublicUrl(caminho);

    if (!data?.publicUrl) {
      throw new Error('Não foi possível obter a URL pública da imagem enviada.');
    }

    return data.publicUrl;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(
      'Erro de rede ao enviar a imagem. Verifique sua conexão com a internet e tente novamente.'
    );
  }
}

export async function excluirImagem(urlPublica) {
  if (!urlPublica || typeof urlPublica !== 'string') {
    return;
  }

  const marcador = `/object/public/${SUPABASE_BUCKET}/`;
  const indice = urlPublica.indexOf(marcador);

  if (indice === -1) {
    return;
  }

  try {
    const caminhoBruto = urlPublica
      .slice(indice + marcador.length)
      .split('?')[0];
    const caminhoRelativo = decodeURIComponent(caminhoBruto);

    if (!caminhoRelativo) {
      return;
    }

    await supabase.storage.from(SUPABASE_BUCKET).remove([caminhoRelativo]);
  } catch {
    // Ignora silenciosamente caso o arquivo já não exista ou haja erro na remoção
  }
}
