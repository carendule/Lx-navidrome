package nativeapi

type onlineScriptInfo struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	Version     string `json:"version"`
	Author      string `json:"author"`
	Homepage    string `json:"homepage"`
}

func (s onlineSource) scriptInfo() onlineScriptInfo {
	return onlineScriptInfo{s.Name, s.Description, s.Version, s.Author, s.Homepage}
}

func (s scriptMetadata) scriptInfo() onlineScriptInfo {
	return onlineScriptInfo{s.Name, s.Description, s.Version, s.Author, s.Homepage}
}

const nodeOnlineScriptAPI = `
const lxZlib = {
  inflate: buffer => new Promise((resolve, reject) =>
    zlib.inflate(Buffer.from(buffer), (err, output) => err ? reject(err) : resolve(output))),
  deflate: buffer => new Promise((resolve, reject) =>
    zlib.deflate(Buffer.from(buffer), (err, output) => err ? reject(err) : resolve(output))),
};

const lxRSAEncrypt = (buffer, key) => {
  const data = Buffer.from(buffer);
  return crypto.publicEncrypt({ key, padding: crypto.constants.RSA_NO_PADDING },
    Buffer.concat([Buffer.alloc(128 - data.length), data]));
};
`
