// SPDX-License-Identifier: MIT
//! Conservative prefilter for Theia's ripgrep --files stream.
//! A substring or fuzzy match must contain each query token as a subsequence.
//! Never interpret Unicode, fragment boundaries or choice of locale here.

// Compact only complete rows. A skipped prefix continues an earlier chunk.
fn retain(data: &mut [u8], query: &[u8], continued: bool) -> usize {
    let mut start = 0;
    let mut out = 0;
    let mut matched = if continued { query.len() } else { 0 };
    for end in 0..data.len() {
        let b = data[end];
        if b != b'\n' {
            if !b.is_ascii() || b == b'\r' {
                matched = query.len();
            } else if matched < query.len() && b.eq_ignore_ascii_case(&query[matched]) {
                matched += 1;
            }
            continue;
        }
        if matched == query.len() {
            if start != out {
                data.copy_within(start..=end, out);
            }
            out += end + 1 - start;
        }
        start = end + 1;
        matched = 0;
    }
    data.copy_within(start.., out);
    out + data.len() - start
}

// Match the porcelain line separator /\r\n|\r|\n/g across arbitrary chunks.
fn separators(data: &[u8], mut cr: bool) -> usize {
    let mut total = 0;
    for &b in data {
        total += usize::from(b == b'\r' || (b == b'\n' && !cr));
        cr = b == b'\r';
    }
    total
}

// The host supplies valid UTF-8 from Buffer.from(text). A four-byte scalar
// consumes two Monaco UTF-16 code units. Visit each byte only once per line.
fn units(data: &[u8]) -> usize {
    data.iter()
        .map(|&b| usize::from(b & 0xc0 != 0x80) + usize::from(b >= 0xf0))
        .sum()
}

#[cfg(target_arch = "wasm32")]
mod wasm {
    use std::cell::RefCell;

    // One synchronous call at a time, no imports, no heap allocations.
    const QUERY: usize = 128;
    const BLOCK: usize = 65536;
    thread_local! {
        static BUFFER: RefCell<[u8; QUERY + BLOCK]> = const { RefCell::new([0; QUERY + BLOCK]) };
    }

    #[no_mangle]
    pub extern "C" fn buffer() -> *mut u8 {
        BUFFER.with(|b| b.as_ptr().cast())
    }

    #[no_mangle]
    pub extern "C" fn lines(len: usize, cr: bool) -> usize {
        BUFFER.with_borrow(|b| super::separators(&b[..len], cr))
    }

    #[no_mangle]
    pub extern "C" fn utf16(start: usize, end: usize) -> usize {
        BUFFER.with_borrow(|b| super::units(&b[start..end]))
    }

    #[no_mangle]
    pub extern "C" fn filter(len: usize, count: usize, continued: bool) -> usize {
        BUFFER.with_borrow_mut(|buffer| {
            let (query, data) = buffer.split_at_mut(QUERY);
            super::retain(&mut data[..len], &query[..count], continued)
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn offsets_and_git_records() {
        for text in ["foo", "🍲 🥗", "é雪", "العربية"] {
            assert_eq!(units(text.as_bytes()), text.encode_utf16().count());
        }
        assert_eq!(separators(b"\na\nb\r\nc\r", true), 3);
    }

    #[test]
    fn keeps_possible_and_ambiguous_rows() {
        let mut data = b"end\nOther.js\nApPlE.ts\npale\n\xc3\xa9\nx\ry\npart".to_vec();
        let n = retain(&mut data, b"ape", true);
        assert_eq!(&data[..n], b"end\nApPlE.ts\n\xc3\xa9\nx\ry\npart");
    }

    #[test]
    fn preserves_multiplicity_and_order() {
        let mut data = b"a\nAbA\nba\nAbA\nabba\n".to_vec();
        let n = retain(&mut data, b"aba", false);
        assert_eq!(&data[..n], b"AbA\nAbA\nabba\n");
    }
}
