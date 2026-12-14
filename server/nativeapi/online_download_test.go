package nativeapi

import (
	"context"

	. "github.com/onsi/ginkgo/v2"
	. "github.com/onsi/gomega"
)

var _ = Describe("executeOnlineDownloadScript", func() {
	It("exposes an lx-music-like environment that fingerprinting scripts accept", func() {
		script := `
			lx.on('request', () => Promise.resolve('http://example.com/' + typeof require + '/' + lx.platform));
			lx.send('inited', { sources: { tx: {} } });
		`
		url, _, err := executeOnlineDownloadScript(context.Background(),
			onlineSource{ID: "env-fingerprint-spec", Name: "env"},
			onlineDownloadResolveInput{Script: script, Source: "tx", MusicInfo: map[string]any{}, Quality: "128k"})

		Expect(err).ToNot(HaveOccurred())
		Expect(url).To(Equal("http://example.com/undefined/web"))
	})
})
