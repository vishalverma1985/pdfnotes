import mongoose from 'mongoose';

const ProductSchema = new mongoose.Schema(
  {
    sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, required: true },
    category: { type: String, required: true },
    tags: [{ type: String }],
    pricePaise: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    fileKey: { type: String, required: true },
    previewImageUrl: { type: String },
    isPublished: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date }
  },
  { timestamps: true }
);

ProductSchema.index({ sellerId: 1, isDeleted: 1, isPublished: 1 });
ProductSchema.index({ category: 1, pricePaise: 1 });
ProductSchema.index({ title: 'text', description: 'text', tags: 'text' });

export const Product = mongoose.model('Product', ProductSchema);
