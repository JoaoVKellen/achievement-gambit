/** As reações que se mandam no cartão de um amigo (a app e o servidor usam a mesma lista). */
export const REACTION_KINDS = ['coracao', 'raio', 'moeda', 'fantasma', 'caveira'] as const
export type ReactionKind = (typeof REACTION_KINDS)[number]
