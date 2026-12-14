package nativeapi

import (
	"context"
	"time"

	. "github.com/onsi/ginkgo/v2"
	. "github.com/onsi/gomega"
)

var _ = Describe("ScriptExecutor", func() {
	It("asks for native VM mode when a script needs require", func() {
		res := NewScriptExecutorWithOptions(5*time.Second, false).Execute(context.Background(), `
			require('fs');
			lx.send('inited', { sources: { tx: {} } });
		`)

		Expect(res.Valid).To(BeFalse())
		Expect(res.RequireUnsafe).To(BeTrue())
	})
})
