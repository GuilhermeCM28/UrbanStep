import express from 'express';
import controller from '../controllers/imagemProdutoController.js';

export default (app) => {
  app.post('/admin/product-images', express.raw({ type: 'image/*', limit: '4mb' }), controller.upload);
  app.delete('/admin/product-images/:imageId', controller.remover);
};
