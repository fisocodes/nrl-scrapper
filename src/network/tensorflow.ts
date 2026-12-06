import * as tf from "@tensorflow/tfjs";

// Silences the "install the node backend" banner, which would break the terminal UI.
// The pure JavaScript backend is fast enough for a dataset of this size.
tf.enableProdMode();

export { tf };
