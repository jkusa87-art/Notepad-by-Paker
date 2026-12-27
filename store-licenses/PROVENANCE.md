# Native dependency notices for the Store review
The exact Notepad 0.3.13 candidate (SHA-256 87629d050411929a15cedb29c3e5e850297a879093f616dd557484323fc01a65) contained sherpa-onnx-node and sherpa-onnx-win-x64 2.0.4 (Apache-2.0), koffi 2.16.4 (MIT, licence already present), ONNX Runtime DLLs with ProductVersion 1.28.2. The two ONNX hashes are pinned in the review workflow.
Sources for the unmodified notices:
- https://github.com/k2-fsa/sherpa-onnx/blob/v2.0.4/LICENSE
- https://github.com/microsoft/onnxruntime/blob/v1.28.2/LICENSE
- https://github.com/microsoft/onnxruntime/blob/v1.28.2/ThirdPartyNotices.txt
- https://github.com/k2-fsa/sherpa-onnx/blob/v2.0.4/cmake/onnxruntime-win-x64.cmake
These files close the identified omission of the named licence texts only. The native build's complete third-party dependency and corresponding-source review, exact upstream binary matching, and functionality/OAuth review remain mandatory. No change to production channels, no distribution clearance claimed.
