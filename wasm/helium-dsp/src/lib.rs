//! Helium Tools - High-Performance Rust WebAssembly Image & Audio DSP Kernel
//! Zero dependencies, zero uploads, compiles to a tiny standalone .wasm module.

use std::alloc::{alloc as std_alloc, dealloc as std_dealloc, Layout};
use std::f32::consts::PI;
use std::slice;

#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    if len == 0 {
        return std::ptr::null_mut();
    }
    let align = 16;
    let layout = match Layout::from_size_align(len, align) {
        Ok(l) => l,
        Err(_) => return std::ptr::null_mut(),
    };
    unsafe { std_alloc(layout) }
}

#[no_mangle]
pub extern "C" fn dealloc(ptr: *mut u8, len: usize) {
    if ptr.is_null() || len == 0 {
        return;
    }
    if let Ok(layout) = Layout::from_size_align(len, 16) {
        unsafe { std_dealloc(ptr, layout) }
    }
}

#[inline(always)]
fn sinc(x: f32) -> f32 {
    if x.abs() < 1e-6 {
        return 1.0;
    }
    let px = PI * x;
    px.sin() / px
}

#[inline(always)]
fn lanczos3(x: f32) -> f32 {
    if x.abs() >= 3.0 {
        return 0.0;
    }
    sinc(x) * sinc(x / 3.0)
}

#[inline(always)]
fn clamp_u8(v: f32) -> u8 {
    if v <= 0.0 {
        0
    } else if v >= 255.0 {
        255
    } else {
        (v + 0.5) as u8
    }
}

/// Precompute separable Lanczos-3 weights flattened into compact arrays.
fn build_weights(src_len: usize, dst_len: usize) -> (Vec<usize>, Vec<usize>, Vec<usize>, Vec<f32>) {
    let scale = src_len as f32 / dst_len as f32;
    let support = if scale > 1.0 { 3.0 * scale } else { 3.0 };
    let norm = if scale > 1.0 { 1.0 / scale } else { 1.0 };

    let mut offsets = Vec::with_capacity(dst_len);
    let mut counts = Vec::with_capacity(dst_len);
    let mut indices = Vec::with_capacity(dst_len * 8);
    let mut weights = Vec::with_capacity(dst_len * 8);

    for i in 0..dst_len {
        let center = (i as f32 + 0.5) * scale - 0.5;
        let left = (center - support).floor().max(0.0) as usize;
        let right = (center + support).ceil().min((src_len - 1) as f32) as usize;
        let start = indices.len();
        let mut sum = 0.0f32;
        for s in left..=right {
            let w = lanczos3((s as f32 - center) * norm);
            indices.push(s);
            weights.push(w);
            sum += w;
        }
        let count = indices.len() - start;
        if sum.abs() > 1e-8 {
            let inv = 1.0 / sum;
            for w in &mut weights[start..start + count] {
                *w *= inv;
            }
        }
        offsets.push(start);
        counts.push(count);
    }

    (offsets, counts, indices, weights)
}

/// Separable Lanczos-3 RGBA resampler (returns 0 on success).
#[no_mangle]
pub extern "C" fn lanczos3_resize_rgba(
    src_ptr: *const u8,
    src_w: usize,
    src_h: usize,
    dst_ptr: *mut u8,
    dst_w: usize,
    dst_h: usize,
) -> i32 {
    if src_ptr.is_null() || dst_ptr.is_null() || src_w == 0 || src_h == 0 || dst_w == 0 || dst_h == 0
    {
        return -1;
    }

    let src = unsafe { slice::from_raw_parts(src_ptr, src_w * src_h * 4) };
    let dst = unsafe { slice::from_raw_parts_mut(dst_ptr, dst_w * dst_h * 4) };

    let mut tmp = vec![0.0f32; dst_w * src_h * 4];
    let (ox, cx, ix, wx) = build_weights(src_w, dst_w);

    // Horizontal pass
    for y in 0..src_h {
        let srow = y * src_w * 4;
        let trow = y * dst_w * 4;
        for x in 0..dst_w {
            let start = ox[x];
            let count = cx[x];
            let mut r = 0.0f32;
            let mut g = 0.0f32;
            let mut b = 0.0f32;
            let mut a = 0.0f32;
            for k in 0..count {
                let si = srow + ix[start + k] * 4;
                let w = wx[start + k];
                r += src[si] as f32 * w;
                g += src[si + 1] as f32 * w;
                b += src[si + 2] as f32 * w;
                a += src[si + 3] as f32 * w;
            }
            let ti = trow + x * 4;
            tmp[ti] = r;
            tmp[ti + 1] = g;
            tmp[ti + 2] = b;
            tmp[ti + 3] = a;
        }
    }

    // Vertical pass
    let (oy, cy, iy, wy) = build_weights(src_h, dst_h);
    for y in 0..dst_h {
        let start = oy[y];
        let count = cy[y];
        let drow = y * dst_w * 4;
        for x in 0..dst_w {
            let mut r = 0.0f32;
            let mut g = 0.0f32;
            let mut b = 0.0f32;
            let mut a = 0.0f32;
            for k in 0..count {
                let ti = (iy[start + k] * dst_w + x) * 4;
                let w = wy[start + k];
                r += tmp[ti] * w;
                g += tmp[ti + 1] * w;
                b += tmp[ti + 2] * w;
                a += tmp[ti + 3] * w;
            }
            let di = drow + x * 4;
            dst[di] = clamp_u8(r);
            dst[di + 1] = clamp_u8(g);
            dst[di + 2] = clamp_u8(b);
            dst[di + 3] = clamp_u8(a);
        }
    }
    0
}

/// Fused Edge-Preserving Denoise + Contrast Adaptive Sharpening (CAS)
/// with anti-ringing clamp + Contrast + Vibrance + optional Original Blend.
#[no_mangle]
pub extern "C" fn cas_enhance_rgba(
    buf_ptr: *mut u8,
    w: usize,
    h: usize,
    sharp_pct: f32,
    contrast_pct: f32,
    denoise_pct: f32,
    vib_pct: f32,
    orig_ptr: *const u8,
    blend_pct: f32,
) -> i32 {
    if buf_ptr.is_null() || w == 0 || h == 0 {
        return -1;
    }
    let len = w * h * 4;
    let buf = unsafe { slice::from_raw_parts_mut(buf_ptr, len) };
    let src = buf.to_vec();

    let base: Vec<u8> = if denoise_pct > 0.0 {
        let mut smoothed = vec![0u8; len];
        let mix = (denoise_pct / 100.0) * 0.65;
        let inv_mix = 1.0 - mix;
        let thresh = 14.0 + denoise_pct * 0.42;
        let inv_thresh = 1.0 / thresh;

        for y in 0..h {
            let y0 = y.saturating_sub(1);
            let y1 = (y + 1).min(h - 1);
            for x in 0..w {
                let x0 = x.saturating_sub(1);
                let x1 = (x + 1).min(w - 1);
                let ci = (y * w + x) * 4;
                let cr = src[ci] as f32;
                let cg = src[ci + 1] as f32;
                let cb = src[ci + 2] as f32;
                let mut sr = 0.0f32;
                let mut sg = 0.0f32;
                let mut sb = 0.0f32;
                let mut sw = 0.0f32;

                for ny in y0..=y1 {
                    let row = ny * w;
                    for nx in x0..=x1 {
                        let ni = (row + nx) * 4;
                        let nr = src[ni] as f32;
                        let ng = src[ni + 1] as f32;
                        let nb = src[ni + 2] as f32;
                        let diff = ((nr - cr).abs() + (ng - cg).abs() + (nb - cb).abs()) * 0.3333333;
                        if diff < thresh {
                            let wt = 1.0 - diff * inv_thresh;
                            sr += nr * wt;
                            sg += ng * wt;
                            sb += nb * wt;
                            sw += wt;
                        }
                    }
                }
                if sw > 0.0 {
                    let inv_sw = 1.0 / sw;
                    smoothed[ci] = clamp_u8(cr * inv_mix + sr * inv_sw * mix);
                    smoothed[ci + 1] = clamp_u8(cg * inv_mix + sg * inv_sw * mix);
                    smoothed[ci + 2] = clamp_u8(cb * inv_mix + sb * inv_sw * mix);
                } else {
                    smoothed[ci] = src[ci];
                    smoothed[ci + 1] = src[ci + 1];
                    smoothed[ci + 2] = src[ci + 2];
                }
                smoothed[ci + 3] = src[ci + 3];
            }
        }
        smoothed
    } else {
        src
    };

    let do_cas = sharp_pct > 0.0;
    let peak = -1.0 / (8.0 - (sharp_pct / 100.0) * 3.0);
    let c_factor = 1.0 + contrast_pct / 100.0;
    let vib_amt = vib_pct / 100.0;
    let blend = (blend_pct / 100.0).clamp(0.0, 1.0);
    let use_orig = !orig_ptr.is_null() && blend < 0.999;
    let orig = if use_orig {
        Some(unsafe { slice::from_raw_parts(orig_ptr, len) })
    } else {
        None
    };

    for y in 0..h {
        let ym = y.saturating_sub(1) * w;
        let yc = y * w;
        let yp = (y + 1).min(h - 1) * w;
        for x in 0..w {
            let xm = x.saturating_sub(1);
            let xp = (x + 1).min(w - 1);
            let i = (yc + x) * 4;
            let mut r = base[i] as f32;
            let mut g = base[i + 1] as f32;
            let mut b = base[i + 2] as f32;

            if do_cas {
                let iu = (ym + x) * 4;
                let id = (yp + x) * 4;
                let il = (yc + xm) * 4;
                let ir = (yc + xp) * 4;
                let mut ch_out = [r, g, b];
                for ch in 0..3 {
                    let c = base[i + ch] as f32 / 255.0;
                    let u = base[iu + ch] as f32 / 255.0;
                    let d = base[id + ch] as f32 / 255.0;
                    let l = base[il + ch] as f32 / 255.0;
                    let rr = base[ir + ch] as f32 / 255.0;
                    let mn = c.min(u).min(d).min(l).min(rr);
                    let mx = c.max(u).max(d).max(l).max(rr);
                    let amp = (mn.min(1.0 - mx) / mx.max(0.0001)).max(0.0).sqrt();
                    let wt = amp * peak;
                    let val = (c + wt * (u + d + l + rr)) / (1.0 + 4.0 * wt);
                    ch_out[ch] = val.clamp(mn, mx) * 255.0;
                }
                r = ch_out[0];
                g = ch_out[1];
                b = ch_out[2];
            }

            if contrast_pct != 0.0 {
                r = (r - 128.0) * c_factor + 128.0;
                g = (g - 128.0) * c_factor + 128.0;
                b = (b - 128.0) * c_factor + 128.0;
            }

            if vib_pct != 0.0 {
                let mx = r.max(g).max(b);
                let mn = r.min(g).min(b);
                let avg = (r + g + b) * 0.3333333;
                let sat = (mx - mn) / 255.0;
                let boost = vib_amt * (1.0 - sat * 0.75);
                r += (r - avg) * boost;
                g += (g - avg) * boost;
                b += (b - avg) * boost;
            }

            if let Some(o) = orig {
                let inv = 1.0 - blend;
                r = o[i] as f32 * inv + r * blend;
                g = o[i + 1] as f32 * inv + g * blend;
                b = o[i + 2] as f32 * inv + b * blend;
            }

            buf[i] = clamp_u8(r);
            buf[i + 1] = clamp_u8(g);
            buf[i + 2] = clamp_u8(b);
            buf[i + 3] = base[i + 3];
        }
    }
    0
}

/// Fast PCM RMS energy peak binning for silence cutting & waveform rendering.
#[no_mangle]
pub extern "C" fn compute_rms_peaks(
    pcm_ptr: *const f32,
    sample_len: usize,
    out_ptr: *mut f32,
    num_bins: usize,
) -> i32 {
    if pcm_ptr.is_null() || out_ptr.is_null() || sample_len == 0 || num_bins == 0 {
        return -1;
    }
    let pcm = unsafe { slice::from_raw_parts(pcm_ptr, sample_len) };
    let out = unsafe { slice::from_raw_parts_mut(out_ptr, num_bins) };
    let step = (sample_len as f64) / (num_bins as f64);

    for b in 0..num_bins {
        let start = (b as f64 * step) as usize;
        let end = (((b + 1) as f64 * step) as usize).min(sample_len).max(start + 1);
        let mut sum = 0.0f64;
        for &s in &pcm[start..end] {
            let v = s as f64;
            sum += v * v;
        }
        out[b] = (sum / (end - start) as f64).sqrt() as f32;
    }
    0
}

/// Sample-accurate RMS noise gate + peak loudness normalization in-place.
#[no_mangle]
pub extern "C" fn apply_gate_and_normalize(
    pcm_ptr: *mut f32,
    sample_len: usize,
    threshold: f32,
    attack_coeff: f32,
    release_coeff: f32,
    target_peak: f32,
) -> f32 {
    if pcm_ptr.is_null() || sample_len == 0 {
        return 0.0;
    }
    let pcm = unsafe { slice::from_raw_parts_mut(pcm_ptr, sample_len) };
    let mut env = 0.0f32;
    let mut gain = 1.0f32;
    let mut peak = 0.0f32;

    for s in pcm.iter_mut() {
        let abs = s.abs();
        let coeff = if abs > env { attack_coeff } else { release_coeff };
        env = coeff * env + (1.0 - coeff) * abs;
        let target_g = if env < threshold { 0.05 } else { 1.0 };
        gain = gain * 0.995 + target_g * 0.005;
        *s *= gain;
        let pa = s.abs();
        if pa > peak {
            peak = pa;
        }
    }

    if target_peak > 0.0 && peak > 1e-6 {
        let norm = target_peak / peak;
        for s in pcm.iter_mut() {
            *s = (*s * norm).clamp(-1.0, 1.0);
        }
        peak = target_peak;
    }
    peak
}
