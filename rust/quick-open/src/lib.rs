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
