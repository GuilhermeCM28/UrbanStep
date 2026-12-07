import { randomUUID } from 'node:crypto';

const extensionsByType = new Map([
  ['image/avif', 'avif'],
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

const configuration = () => {
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'product-images';
  if (!supabaseUrl || !serviceKey) {
    throw new Error('SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY precisam estar configuradas');
  }
  if (!/^[a-z0-9._-]+$/i.test(bucket)) {
    throw new Error('SUPABASE_STORAGE_BUCKET tem formato inválido');
  }
  return { supabaseUrl, serviceKey, bucket };
};

const storageUrl = (supabaseUrl, bucket, objectPath) => (
  `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath.split('/').map(encodeURIComponent).join('/')}`
);

const upload = async (req, res) => {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    return res.status(400).json({ error: 'Envie um arquivo de imagem' });
  }

  const contentType = req.headers['content-type'];
  const extension = extensionsByType.get(contentType);
  if (!extension) {
    return res.status(415).json({ error: 'Formato não aceito. Use JPEG, PNG, WebP ou AVIF' });
  }

  try {
    const { supabaseUrl, serviceKey, bucket } = configuration();
    const imageId = `${randomUUID()}.${extension}`;
    const objectPath = `products/${imageId}`;
    const response = await fetch(storageUrl(supabaseUrl, bucket, objectPath), {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': contentType,
        'x-upsert': 'false',
      },
      body: req.body,
    });

    if (!response.ok) {
      console.error(`Supabase Storage upload failed with status ${response.status}`);
      return res.status(502).json({ error: 'Não foi possível salvar a imagem no Supabase Storage' });
    }

    return res.status(201).json({
      imageId,
      imagemUrl: `${supabaseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${objectPath.split('/').map(encodeURIComponent).join('/')}`,
    });
  } catch (error) {
    if (error.message.startsWith('SUPABASE_') || error.message.startsWith('SUPABASE_STORAGE_')) {
      return res.status(503).json({ error: error.message });
    }
    console.error('Supabase Storage upload request failed:', error);
    return res.status(502).json({ error: 'Não foi possível conectar ao Supabase Storage' });
  }
};

const remover = async (req, res) => {
  const { imageId } = req.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp|avif)$/i.test(imageId)) {
    return res.status(400).json({ error: 'Identificador da imagem inválido' });
  }

  try {
    const { supabaseUrl, serviceKey, bucket } = configuration();
    const response = await fetch(storageUrl(supabaseUrl, bucket, `products/${imageId}`), {
      method: 'DELETE',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
    });
    if (!response.ok) {
      console.error(`Supabase Storage delete failed with status ${response.status}`);
      return res.status(502).json({ error: 'Não foi possível remover a imagem do Supabase Storage' });
    }
    return res.status(204).send();
  } catch (error) {
    if (error.message.startsWith('SUPABASE_') || error.message.startsWith('SUPABASE_STORAGE_')) {
      return res.status(503).json({ error: error.message });
    }
    console.error('Supabase Storage delete request failed:', error);
    return res.status(502).json({ error: 'Não foi possível conectar ao Supabase Storage' });
  }
};

export default { upload, remover };
